import postgres from "postgres";
const allow=new Set("CONNECT_TIMEOUT CONNECTION_CLOSED ECONNREFUSED ECONNRESET ENOTFOUND EAI_AGAIN UNABLE_TO_VERIFY_LEAF_SIGNATURE UNABLE_TO_GET_ISSUER_CERT UNABLE_TO_GET_ISSUER_CERT_LOCALLY SELF_SIGNED_CERT_IN_CHAIN DEPTH_ZERO_SELF_SIGNED_CERT CERT_HAS_EXPIRED ERR_TLS_CERT_ALTNAME_INVALID 28P01 28000 08P01 42501 3D000 57014 XX000".split(" "));
async function probe(key,role,timeout){
let sql; const start=Date.now();
try{
const dsn=process.env[key];const u=new URL(dsn);
if(u.protocol!=="postgresql:"||u.host!=="aws-0-eu-west-1.pooler.supabase.com:5432"||u.username!==role+".omvquqmkbypfrxjluhcw"||u.pathname!=="/postgres"||u.search||u.hash)throw {code:"unexpected_target"};
sql=postgres(dsn,{max:1,prepare:false,ssl:{rejectUnauthorized:true},connect_timeout:timeout,idle_timeout:2,connection:{statement_timeout:1000,lock_timeout:500,idle_in_transaction_session_timeout:1500,timezone:"UTC",datestyle:"ISO, YMD",application_name:"jobsearch_jobicy"}});
const [r]=await sql.begin("isolation level read committed read only",tx=>tx.unsafe("select current_user = session_user as same_role, current_user = $1 as expected_role, current_setting($$TimeZone$$) = $$UTC$$ as utc, current_setting($$DateStyle$$) = $$ISO, YMD$$ as date_ok, current_setting($$transaction_read_only$$) = $$on$$ as readonly",[role]));
console.log("[jobicy-preview-db]",key,JSON.stringify({result:"connected",milliseconds:Date.now()-start,sameRole:r?.same_role===true,expectedRole:r?.expected_role===true,utc:r?.utc===true,dateOK:r?.date_ok===true,readOnly:r?.readonly===true}));
}catch(e){
const code=e?.code;const safe=code==="unexpected_target"?code:allow.has(code)?code:"other";
console.log("[jobicy-preview-db]",key,JSON.stringify({result:safe,timeout,milliseconds:Date.now()-start}));
if(safe==="CONNECT_TIMEOUT"&&timeout===1)return true;
}finally{ if(sql)try{await sql.end({timeout:1});}catch{} }
}
if(process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_GIT_COMMIT_REF==="jobicy-preview"&&process.env.JOBICY_MODE==="preview-smoke"){
for(const [k,r] of [["JOBICY_READER_URL","jobsearch_jobicy_reader"],["JOBICY_WRITER_URL","jobsearch_jobicy_writer"]])if(await probe(k,r,1))await probe(k,r,5);
}else console.log("[jobicy-preview-db] skipped outside dedicated Preview");
