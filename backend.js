// Data layer. Uses Firebase when firebase-config.js has a config, otherwise a demo store in this browser.
async function loadCfg(){try{const t=await (await fetch('firebase-config.js',{cache:'no-store'})).text();const m=t.match(/firebaseConfig\s*=\s*(\{[\s\S]*?\})/);return m?Function('return '+m[1])():null}catch(e){return null}}
const CODE_CH='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const mkCode=()=>Array.from({length:6},()=>CODE_CH[Math.floor(Math.random()*CODE_CH.length)]).join('');

// ---------------- demo (localStorage) ----------------
function demoBackend(){
  const K='ornek-demo-db';
  const load=()=>{try{return JSON.parse(localStorage.getItem(K))||{users:{},classes:{},progress:{},session:null}}catch(e){return {users:{},classes:{},progress:{},session:null}}};
  let db=load();const save=()=>{try{localStorage.setItem(K,JSON.stringify(db))}catch(e){}};
  const id=()=>Math.random().toString(36).slice(2,12);
  let cb=()=>{};const pub=u=>u&&{uid:u.uid,name:u.name,role:u.role,classes:u.classes||[],points:u.points||0,email:u.email};
  const err=c=>{const e=new Error(c);e.code=c;throw e};
  return {mode:'demo',
    init(f){cb=f;f(pub(db.users[db.session]))},
    async register({name,email,pass,role}){email=email.trim().toLowerCase();if(Object.values(db.users).some(u=>u.email===email))err('auth/email-already-in-use');if(pass.length<6)err('auth/weak-password');
      const uid=id();db.users[uid]={uid,name,email,pass,role,classes:[],teachers:[],points:0};db.session=uid;save();cb(pub(db.users[uid]))},
    async login(email,pass){email=email.trim().toLowerCase();const u=Object.values(db.users).find(u=>u.email===email);if(!u||u.pass!==pass)err('auth/invalid-credential');db.session=u.uid;save();cb(pub(u))},
    async logout(){db.session=null;save();cb(null)},
    async reset(){err('demo/no-email')},
    async me(){return pub(db.users[db.session])},
    async addPoints(uid,n){db.users[uid].points=(db.users[uid].points||0)+n;save()},
    async progress(uid){return {...(db.progress[uid]||{})}},
    async saveProgress(uid,sid,rec){(db.progress[uid]=db.progress[uid]||{})[sid]=rec;save()},
    async createClass(name){const u=db.users[db.session],cid=id();db.classes[cid]={id:cid,name,teacherId:u.uid,teacherName:u.name,code:mkCode(),members:{},assignments:{},createdAt:Date.now()};save();return cid},
    async teacherClasses(){return Object.values(db.classes).filter(c=>c.teacherId===db.session).map(c=>({...c,count:Object.keys(c.members).length}))},
    async getClass(cid){const c=db.classes[cid];return c?{...c}:null},
    async findByCode(code){return Object.values(db.classes).find(c=>c.code===code.trim().toUpperCase())||null},
    async join(cid){const u=db.users[db.session],c=db.classes[cid];c.members[u.uid]={uid:u.uid,name:u.name,joinedAt:Date.now()};if(!u.classes.includes(cid))u.classes.push(cid);if(!u.teachers.includes(c.teacherId))u.teachers.push(c.teacherId);save();cb(pub(u))},
    async members(cid){return Object.values(db.classes[cid].members)},
    async removeMember(cid,uid){delete db.classes[cid].members[uid];save()},
    async assignments(cid){return Object.values(db.classes[cid].assignments).sort((a,b)=>(a.due||'').localeCompare(b.due||''))},
    async addAssignment(cid,a){const aid=id();db.classes[cid].assignments[aid]={...a,id:aid,createdAt:Date.now()};save()},
    async delAssignment(cid,aid){delete db.classes[cid].assignments[aid];save()},
    async deleteClass(cid){delete db.classes[cid];save()}
  };
}

// ---------------- Firebase ----------------
async function firebaseBackend(cfg){
  const V='10.12.2',B=`https://www.gstatic.com/firebasejs/${V}/`;
  const [{initializeApp},A,F]=await Promise.all([import(B+'firebase-app.js'),import(B+'firebase-auth.js'),import(B+'firebase-firestore.js')]);
  const app=initializeApp(cfg),auth=A.getAuth(app),db=F.getFirestore(app);
  const {doc,getDoc,setDoc,updateDoc,deleteDoc,collection,getDocs,addDoc,query,where,arrayUnion,increment,serverTimestamp}=F;
  let cached=null;
  const readMe=async uid=>{const s=await getDoc(doc(db,'users',uid));if(!s.exists())return null;const d=s.data();return {uid,name:d.name,role:d.role,classes:d.classes||[],points:d.points||0,email:auth.currentUser?.email}};
  let pendingReg=null;
  return {mode:'firebase',
    init(f){A.onAuthStateChanged(auth,async u=>{if(!u){cached=null;f(null);return}
      let me=await readMe(u.uid);
      if(!me&&pendingReg){await pendingReg;me=await readMe(u.uid)}
      if(!me){await setDoc(doc(db,'users',u.uid),{name:u.displayName||u.email.split('@')[0],role:'student',classes:[],teachers:[],points:0,createdAt:serverTimestamp()});me=await readMe(u.uid)}
      cached=me;f(me)})},
    async register({name,email,pass,role}){let res;pendingReg=new Promise(r=>res=r);
      try{const c=await A.createUserWithEmailAndPassword(auth,email.trim(),pass);await A.updateProfile(c.user,{displayName:name});
        await setDoc(doc(db,'users',c.user.uid),{name,role,classes:[],teachers:[],points:0,createdAt:serverTimestamp()})}
      finally{res();pendingReg=null}},
    async login(email,pass){await A.signInWithEmailAndPassword(auth,email.trim(),pass)},
    async logout(){await A.signOut(auth)},
    async reset(email){await A.sendPasswordResetEmail(auth,email.trim())},
    async me(){return auth.currentUser?readMe(auth.currentUser.uid):null},
    async addPoints(uid,n){await updateDoc(doc(db,'users',uid),{points:increment(n)})},
    async progress(uid){const s=await getDocs(collection(db,'users',uid,'progress'));const o={};s.forEach(d=>o[d.id]=d.data());return o},
    async saveProgress(uid,sid,rec){await setDoc(doc(db,'users',uid,'progress',sid),rec)},
    async createClass(name){const u=auth.currentUser,me=cached;let code=mkCode();
      for(let i=0;i<5;i++){const q=await getDocs(query(collection(db,'classes'),where('code','==',code)));if(q.empty)break;code=mkCode()}
      const r=await addDoc(collection(db,'classes'),{name,teacherId:u.uid,teacherName:me?.name||'',code,createdAt:Date.now()});return r.id},
    async teacherClasses(){const s=await getDocs(query(collection(db,'classes'),where('teacherId','==',auth.currentUser.uid)));
      return Promise.all(s.docs.map(async d=>{const m=await getDocs(collection(db,'classes',d.id,'members'));return {id:d.id,...d.data(),count:m.size}}))},
    async getClass(cid){const s=await getDoc(doc(db,'classes',cid));return s.exists()?{id:cid,...s.data()}:null},
    async findByCode(code){const s=await getDocs(query(collection(db,'classes'),where('code','==',code.trim().toUpperCase())));return s.empty?null:{id:s.docs[0].id,...s.docs[0].data()}},
    async join(cid){const u=auth.currentUser,c=await this.getClass(cid);
      await setDoc(doc(db,'classes',cid,'members',u.uid),{uid:u.uid,name:cached?.name||u.displayName||'',joinedAt:Date.now()});
      await updateDoc(doc(db,'users',u.uid),{classes:arrayUnion(cid),teachers:arrayUnion(c.teacherId)});cached=await readMe(u.uid)},
    async members(cid){const s=await getDocs(collection(db,'classes',cid,'members'));return s.docs.map(d=>({uid:d.id,...d.data()}))},
    async removeMember(cid,uid){await deleteDoc(doc(db,'classes',cid,'members',uid))},
    async assignments(cid){const s=await getDocs(collection(db,'classes',cid,'assignments'));return s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.due||'').localeCompare(b.due||''))},
    async addAssignment(cid,a){await addDoc(collection(db,'classes',cid,'assignments'),{...a,createdAt:Date.now()})},
    async delAssignment(cid,aid){await deleteDoc(doc(db,'classes',cid,'assignments',aid))},
    async deleteClass(cid){await deleteDoc(doc(db,'classes',cid))}
  };
}
export async function makeBackend(){
  const firebaseConfig=await loadCfg();
  if(firebaseConfig&&firebaseConfig.apiKey){try{return await firebaseBackend(firebaseConfig)}catch(e){console.error('Firebase failed, using demo mode',e)}}
  return demoBackend();
}
