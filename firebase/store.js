import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, signInAnonymously, signInWithEmailAndPassword, createUserWithEmailAndPassword, linkWithCredential, EmailAuthProvider, updateProfile, signOut, setPersistence, inMemoryPersistence } from "firebase/auth";
import { getFirestore, collection, doc, query, where, orderBy, getDocFromServer, getDocsFromServer, limit, onSnapshot, setDoc, addDoc, runTransaction, serverTimestamp, writeBatch } from "firebase/firestore";
import { createService } from "./service.js";
export async function start(config) {
  const app = getApps().some(a=>a.name==='[DEFAULT]') ? getApp() : initializeApp(config), auth = getAuth(app);
  await auth.authStateReady();
  const user = auth.currentUser || (await signInAnonymously(auth)).user;
  const db = getFirestore(app), uid = user.uid;
  const profile = doc(db, "fzProfiles", uid);
  const prior = await getDocFromServer(profile);
  const feeds = /* @__PURE__ */ new Map();
  function watch(path, field, value) {
    const key = JSON.stringify([path, field, value]);
    const now = Date.now();
    for (const [k, f2] of feeds) if (now - f2.time > 3e4) {
      f2.unsubscribe();
      feeds.delete(k);
    }
    let f = feeds.get(key);
    if (!f) {
      const col = collection(db, path);
      const q = field ? query(col, where(field, "==", value)) : query(col, orderBy("at"));
      f = {};
      feeds.set(key, f);
      f.ready = new Promise((resolve, reject) => {
        f.unsubscribe = onSnapshot(q, (s) => {
          f.rows = s.docs.map((x) => ({ ...x.data({ serverTimestamps: "estimate" }), id: x.id }));
          resolve();
        }, (e) => {
          feeds.delete(key);
          reject(e);
        });
      });
    }
    f.time = now;
    return f.ready.then(() => f.rows);
  }
  const service = createService(uid, {
    watch,
    add: async (path, obj) => (await addDoc(collection(db, path), { ...obj, at: serverTimestamp() })).id,
    transact: (fn) => runTransaction(db, async (t) => fn({
      read: async (path) => {
        const s = await t.get(doc(db, path));
        if (!s.exists()) throw Error("Missing record");
        return s.data();
      },
      update: (path, obj) => t.update(doc(db, path), obj),
      create: (path, obj) => {
        const ref = doc(collection(db, path));
        t.set(ref, { ...obj, at: serverTimestamp() });
        return ref.id;
      }
    }))
  });
  const eventPath = collection(profile, "events");
  let writes = Promise.resolve(), metricWrites=Promise.resolve();
  return {
    account: user.isAnonymous ? null : {name:user.displayName,email:user.email},
    authenticate: async (join,email,password,name) => {
      const result = join ? (auth.currentUser?.isAnonymous ? await linkWithCredential(auth.currentUser,EmailAuthProvider.credential(email,password)) : await createUserWithEmailAndPassword(auth,email,password)) : await signInWithEmailAndPassword(auth,email,password);
      if(join) await updateProfile(result.user,{displayName:name});
      for (const feed of feeds.values()) feed.unsubscribe();
      feeds.clear();
    },
    logout: async () => { for(const feed of feeds.values())feed.unsubscribe();feeds.clear();await Promise.race([metricWrites.catch(()=>{}),new Promise(resolve=>setTimeout(resolve,1500))]);await signOut(auth); },
    request: service,
    load: async () => prior.data()?.state,
    save: (state) => setDoc(profile, { state, at: serverTimestamp() }),
    recordMetric: (e) => {
      metricWrites=metricWrites.catch(()=>{}).then(()=>setDoc(doc(db,"fzUxMetrics",e.id),{...e,at:serverTimestamp()}));
      return metricWrites;
    },
    record: (e) => {
      writes = writes.catch(() => {
      }).then(() => setDoc(doc(eventPath, e.id), { ...e, at: serverTimestamp() }));
      return writes;
    },
    list: async () => {
      await writes;
      return (await getDocsFromServer(query(eventPath, orderBy("at", "desc"), limit(80)))).docs.map((x) => x.data());
    }
  };
}


// Separate named Auth instance to avoid signing the monitor into the borrower app.
export async function monitorConnection(config) {
  const app=getApps().find(a=>a.name==='fazza-monitor')||initializeApp(config,'fazza-monitor');
  const auth=getAuth(app), db=getFirestore(app);
  await setPersistence(auth,inMemoryPersistence);
  await auth.authStateReady();
  return {
    login:(email,password)=>signInWithEmailAndPassword(auth,email,password),
    logout:()=>signOut(auth),
    listen:(success,fail)=>onSnapshot(query(collection(db,'fzUxMetrics'),orderBy('at','desc'),limit(2000)),{includeMetadataChanges:true},
      snap=>success({records:snap.docs.map(d=>({ ...d.data(),id:d.id})),cached:snap.metadata.fromCache}),fail)
  };
}

export async function submitUxEvaluation(config,answers,sentiment) {
  if(!Array.isArray(answers)||answers.length!==10||!answers.every(v=>Number.isInteger(v)&&v>=1&&v<=5)||![-1,0,1].includes(sentiment))throw Error('Missing evaluation fields');
  const app=getApps().find(a=>a.name==='fazza-evaluation')||initializeApp(config,'fazza-evaluation');
  const auth=getAuth(app),db=getFirestore(app);
  await setPersistence(auth,inMemoryPersistence);
  await auth.authStateReady();
  if(!auth.currentUser)await signInAnonymously(auth);
  const attempt=crypto.randomUUID();
  const score=answers.reduce((n,v,i)=>n+(i%2===0?v-1:5-v),0)*2.5;
  const batch=writeBatch(db);
  for(const [kind,value] of [['feedback',sentiment],['sus',score]]){
    const id=crypto.randomUUID();
    batch.set(doc(db,'fzUxMetrics',id),{id,attempt,screen:'feedback',kind,value,at:serverTimestamp()});
  }
  await batch.commit();
  return score;
}
