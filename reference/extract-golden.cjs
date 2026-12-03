// Runs the ORIGINAL prototype code unmodified in a sandbox and dumps its seed + computed outputs.
const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(process.argv[2],'utf8');
const js=html.match(/<script>([\s\S]*)<\/script>/)[1];
const el=()=>({innerHTML:'',classList:{add(){},remove(){},toggle(){}},append(){},remove(){},value:''});
const store={};
const ctx=vm.createContext({console,Math,JSON,Date,Set,Object,Array,String,Number,
  document:{querySelector:el,createElement:el},
  localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v}},setTimeout:()=>{}});
vm.runInContext(js,ctx);
const ev=s=>vm.runInContext(s,ctx);
const out=ev(`(()=>{
 const today=T();
 const students=S.users.filter(u=>u.r=="etudiant");
 const ac=S.loans.filter(l=>!l.ret);
 const cats={};S.loans.forEach(l=>{const c=bk(l.b).c;cats[c]=(cats[c]||0)+1});
 const wk=[];for(let i=5;i>=0;i--){const a=dd(-7*i-6),b=dd(-7*i);wk.push([i,S.loans.filter(l=>l.out>=a&&l.out<=b).length])}
 return {
  generatedOn:today,
  counts:{users:S.users.length,books:S.books.length,copies:S.copies.length,loans:S.loans.length,activeLoans:ac.length,reservations:S.res.length,notes:S.notes.length,categories:[...new Set(S.books.map(b=>b.c))].length},
  users:S.users, books:S.books.map(b=>({...b,copies:S.copies.filter(c=>c.b==b.id).length})),
  loans:S.loans, reservations:S.res,
  copyStatus:{dispo:S.copies.filter(c=>c.st=="dispo").length,prete:S.copies.filter(c=>c.st=="prete").length,reserve:S.copies.filter(c=>c.st=="reserve").length},
  student:Object.fromEntries(students.map(u=>{const ls=S.loans.filter(l=>l.u==u.id),a=ls.filter(l=>!l.ret);
    return [u.e,{activeLoans:a.length,overdue:a.filter(over).length,reservations:S.res.filter(r=>r.u==u.id).length,booksRead:ls.filter(l=>l.ret).length,
      recommendations:recos(u.id).map(r=>({bookId:r.b.id,title:r.b.t,score:r.s,pertinence:r.pc,why:r.why}))}]})),
  librarian:{books:S.books.length,activeLoans:ac.length,overdue:ac.filter(over).length,availableCopies:S.copies.filter(c=>c.st=="dispo").length},
  admin:{users:S.users.length,books:S.books.length,loansTotal:S.loans.length,overdue:ac.filter(over).length,loansByCategory:cats,loansPerWeek_oldestFirst:wk,popular:popular()}
 }})()`);
fs.writeFileSync('prototype-golden.json',JSON.stringify(out,null,2));
const {counts,copyStatus,student,librarian,admin}=out;
console.log(JSON.stringify({counts,copyStatus,librarian,admin:{...admin,popular:admin.popular}},null,1));
for(const [e,s] of Object.entries(student))console.log(e,JSON.stringify({a:s.activeLoans,o:s.overdue,r:s.reservations,read:s.booksRead}),s.recommendations.map(r=>`${r.bookId}:${r.score.toFixed(2)}`).join(' '));
