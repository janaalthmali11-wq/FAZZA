import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword } from "firebase/auth";
import { getFirestore, collection, doc, query, where, orderBy, getDocFromServer, getDocsFromServer, limit, onSnapshot, setDoc, addDoc, runTransaction, serverTimestamp } from "firebase/firestore";
import { createService } from "./service.js";
export async function start(config, credentials) {
  const app = initializeApp(config), auth = getAuth(app);
  await auth.authStateReady();
  const user = (await (credentials.register ? createUserWithEmailAndPassword : signInWithEmailAndPassword)(auth, credentials.email, credentials.password)).user;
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
    readContact: async path => (await getDocFromServer(doc(db,path))).data(),
    writeContact: (path,phone) => setDoc(doc(db,path),{phone,at:serverTimestamp()}),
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
  let writes = Promise.resolve();
  return {
    request: service,
    signOut: async () => { for(const f of feeds.values()) f.unsubscribe(); await auth.signOut(); },
    metric: (event) => setDoc(doc(db, "fzUxMetrics", event.id), { ...event, at: serverTimestamp() }),
    load: async () => prior.data()?.state,
    save: (state) => setDoc(profile, { state, at: serverTimestamp() }),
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
