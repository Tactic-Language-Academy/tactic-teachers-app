/** TACTIC Teachers authentication bridge. Add to the EXISTING ERP Apps Script project.
 * Do not replace the existing doGet. Add the router snippet in SETUP.md.
 * Sheet must be the same ERP spreadsheet containing TeachersInfo and Teachers_<term>.
 * Script property TEACHERS_APP_ORIGIN = https://YOURNAME.github.io (exact origin).
 * Email OTP is required; five-digit IDs alone are not authentication.
 */
const TTA_INFO='TeachersInfo',TTA_SESS='TeacherAppSessions';
const TTA_EXTRA=['TeachersID','Status','TeachersEnglishName','RegistrationStatus','RegistrationSubmittedAt','EmailVerifiedAt','ReviewedAt','ReviewedBy','ApprovedAt','RejectedAt','FirstLoginAt','LastLoginAt'];
const TTA_EVENTS='TeacherRegistrationEvents';
function ttaSetup(){const ss=ttaSS_(),sh=ss.getSheetByName(TTA_INFO);if(!sh)throw Error('TeachersInfo sheet not found');const h=ttaHeaders_(sh);TTA_EXTRA.forEach(x=>{if(!(x in h)){sh.getRange(1,sh.getLastColumn()+1).setValue(x)}});const ses=ss.getSheetByName(TTA_SESS)||ss.insertSheet(TTA_SESS);if(ses.getLastRow()===0)ses.appendRow(['TokenHash','TeachersID','Email','ExpiresAt','RevokedAt']);ses.hideSheet();const events=ss.getSheetByName(TTA_EVENTS)||ss.insertSheet(TTA_EVENTS);if(events.getLastRow()===0)events.appendRow(['TimestampUTC','TeachersID','Event','Actor','Details']);return 'Ready. Existing rows remain unchanged.'}
function ttaEvent_(id,event,actor,details){const sh=ttaSS_().getSheetByName(TTA_EVENTS);if(sh)sh.appendRow([new Date().toISOString(),String(id||''),event,String(actor||'SYSTEM'),String(details||'')]);}
function ttaSetField_(f,key,value){if(f.h[key]!==undefined)f.sh.getRange(f.rowNum,f.h[key]+1).setValue(value)}
function ttaRegistration_(f){const v=ttaGet_(f.row,f.h,'RegistrationStatus').toUpperCase();return v||'APPROVED'}
function ttaSS_(){return SpreadsheetApp.getActiveSpreadsheet()}
function ttaHeaders_(sh){const h=sh.getRange(1,1,1,sh.getLastColumn()).getDisplayValues()[0];return Object.fromEntries(h.map((x,i)=>[String(x).trim(),i]));}
function ttaGet_(r,h,k){return h[k]===undefined?'':String(r[h[k]]||'').trim()}
function ttaId_(s){s=String(s||'').trim();return /^\d{5}$/.test(s)?s:''}
function ttaEmail_(s){s=String(s||'').trim().toLowerCase();return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)?s:''}
function ttaActive_(v){return String(v||'').trim().toUpperCase()==='ACTIVE'}
function ttaRoster_(){const ss=ttaSS_(),all=ss.getSheets().map(x=>x.getName()).filter(x=>/^Teachers_\d{3}$/.test(x)).sort((a,b)=>Number(b.slice(9))-Number(a.slice(9)));return all}
function ttaRosterHas_(id,sheet){const sh=ttaSS_().getSheetByName(sheet);if(!sh)return false;const rows=sh.getDataRange().getDisplayValues();if(!rows.length)return false;const i=rows[0].indexOf('Teacher ID');return i>=0&&rows.slice(1).some(r=>{const x=String(r[i]||'').trim();return x===id||x.endsWith(id)&&/^\d+$/.test(x)})}
function ttaCurrent_(id){const sheets=ttaRoster_();return sheets.length&&ttaRosterHas_(id,sheets[0])?sheets[0].slice(9):''}
function ttaInfo_(id,email){const sh=ttaSS_().getSheetByName(TTA_INFO);if(!sh)throw Error('TeachersInfo not found');const rows=sh.getDataRange().getDisplayValues(),h=ttaHeaders_(sh);for(let i=1;i<rows.length;i++){const r=rows[i],rid=ttaGet_(r,h,'TeachersID')||ttaGet_(r,h,'National ID').slice(-5);if(rid===id&&ttaEmail_(ttaGet_(r,h,'Email'))===email)return {sh,h,row:r,rowNum:i+1}}return null}
function ttaInfoById_(id){const sh=ttaSS_().getSheetByName(TTA_INFO),rows=sh.getDataRange().getDisplayValues(),h=ttaHeaders_(sh);for(let i=1;i<rows.length;i++){const rid=ttaGet_(rows[i],h,'TeachersID')||ttaGet_(rows[i],h,'National ID').slice(-5);if(rid===id)return {sh,h,row:rows[i],rowNum:i+1}}return null}
function ttaRosterName_(id){const sheet=ttaRoster_()[0];if(!sheet)return '';const data=ttaSS_().getSheetByName(sheet).getDataRange().getDisplayValues(),h=data[0]||[],ii=h.indexOf('Teacher ID'),ni=h.indexOf('Teacher Name');if(ii<0||ni<0)return '';const row=data.slice(1).find(r=>String(r[ii]||'').trim().endsWith(id));return row?String(row[ni]||'').trim():''}
function ttaPublic_(found,id){const r=found.row,h=found.h;return {teacherId:id,fullName:ttaGet_(r,h,'Full Name'),englishName:ttaGet_(r,h,'TeachersEnglishName')||ttaRosterName_(id),email:ttaGet_(r,h,'Email'),phone:ttaGet_(r,h,'Phone'),shaba:ttaGet_(r,h,'Shaba'),birthDate:ttaGet_(r,h,'Birth Date')}}
function ttaAssert_(id,email){if(!ttaCurrent_(id))throw Error('Your account is not active in the current term.');const found=ttaInfo_(id,email);if(!found)throw Error('Account not registered. Please sign up.');if(ttaRegistration_(found)!=='APPROVED')throw Error('Registration is pending institute approval.');if(!ttaActive_(ttaGet_(found.row,found.h,'Status')))throw Error('This account has been deactivated.');return found}
function ttaDigest_(s){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s).map(b=>('0'+(b&255).toString(16)).slice(-2)).join('')}
function ttaRequestCode(id,email,purpose){id=ttaId_(id);email=ttaEmail_(email);purpose=purpose==='signup'?'signup':'login';if(!id||!email)throw Error('Enter a valid email and teacher identity.');if(purpose==='login')ttaAssert_(id,email);else if(ttaInfoById_(id))throw Error('This Teacher ID is already registered. Contact the institute if your email has changed.');const cache=CacheService.getScriptCache(),key=ttaDigest_(purpose+'|'+id+'|'+email);if(cache.get('cool_'+key))throw Error('Please wait before requesting another code.');const code=String(100000+Math.floor(Math.random()*900000));cache.put('otp_'+key,ttaDigest_(code),600);cache.put('cool_'+key,'1',60);MailApp.sendEmail({to:email,subject:'TACTIC Teachers verification code',body:'Your TACTIC Teachers verification code is: '+code+'\nIt expires in 10 minutes. If you did not request it, ignore this email.'});ttaEvent_(id,'EMAIL_CODE_REQUESTED','TEACHER',purpose);return {sent:true}}
function ttaVerifyCode_(id,email,purpose,code){const cache=CacheService.getScriptCache(),key=ttaDigest_(purpose+'|'+id+'|'+email),value=cache.get('otp_'+key);const tries=Number(cache.get('tries_'+key)||0);if(tries>=5)throw Error('Too many attempts. Request a new code.');if(!value||value!==ttaDigest_(String(code||''))){cache.put('tries_'+key,String(tries+1),600);throw Error('Invalid or expired verification code.')}cache.remove('tries_'+key);cache.remove('otp_'+key)}
function ttaNewSession_(id,email){const token=Utilities.getUuid()+'.'+Utilities.getUuid(),hash=ttaDigest_(token),expires=new Date(Date.now()+6*3600*1000).toISOString();ttaSS_().getSheetByName(TTA_SESS).appendRow([hash,id,email,expires,'']);return {token,expires}}
function ttaVerifyLogin(id,email,code){id=ttaId_(id);email=ttaEmail_(email);if(!id||!email)throw Error('Invalid account');ttaVerifyCode_(id,email,'login',code);const f=ttaAssert_(id,email);const now=new Date().toISOString();if(!ttaGet_(f.row,f.h,'FirstLoginAt'))ttaSetField_(f,'FirstLoginAt',now);ttaSetField_(f,'LastLoginAt',now);ttaEvent_(id,'LOGIN_SUCCESS','TEACHER','');return {...ttaNewSession_(id,email),profile:ttaPublic_(f,id),terms:ttaTerms_(id)}}
function ttaSignUp(data,code){
 data=data||{};const nationalId=String(data.nationalId||'').trim();
 if(!/^\d{10}$/.test(nationalId))throw Error('National ID must contain exactly ten digits');
 const id=nationalId.slice(-5),email=ttaEmail_(data.email);
 if(!email)throw Error('Invalid email');
 if(ttaInfoById_(id))throw Error('This Teacher ID is already registered. Contact the institute.');
 ttaVerifyCode_(id,email,'signup',code);
 const sh=ttaSS_().getSheetByName(TTA_INFO),h=ttaHeaders_(sh),values=Array(sh.getLastColumn()).fill('');
 const now=new Date().toISOString();
 const fields={'National ID':nationalId,'Full Name':data.fullName,'Birth Date':data.birthDate,'Email':email,'Phone':data.phone,'Shaba':data.shaba,'TeachersID':id,'Status':'INACTIVE','RegistrationStatus':'PENDING','TeachersEnglishName':data.englishName,'RegistrationSubmittedAt':now,'EmailVerifiedAt':now};
 Object.entries(fields).forEach(([k,v])=>{if(h[k]!==undefined)values[h[k]]=String(v||'').trim().replace(/^[=+@-]/,'')});
 if(!values[h['Full Name']]||!values[h['TeachersEnglishName']]||!values[h['Phone']])throw Error('Complete the required fields');
 if(h['Timestamp']!==undefined)values[h['Timestamp']]=new Date();
 const uploaded=ttaUploadDocuments_(data.files,data.fullName,id);
 if(h['Download Links']!==undefined)values[h['Download Links']]=uploaded.join('\n');
 if(h['Folder Link']!==undefined)values[h['Folder Link']]=uploaded.join('\n');
 const lock=LockService.getScriptLock();lock.waitLock(10000);
 try{if(ttaInfoById_(id))throw Error('Account already exists');sh.appendRow(values)}finally{lock.releaseLock()}
 ttaEvent_(id,'REGISTRATION_SUBMITTED','TEACHER','');ttaEvent_(id,'EMAIL_VERIFIED','TEACHER','');
 return {submitted:true,status:'PENDING'}
}
function ttaUploadDocuments_(files,name,id){
 const folderId=PropertiesService.getScriptProperties().getProperty('TTA_DOC_FOLDER_ID');
 if(!folderId)throw Error('Set TTA_DOC_FOLDER_ID before enabling registration');
 if(!files||!Array.isArray(files)||files.length<3)throw Error('Upload all three required documents');
 const parent=DriveApp.getFolderById(folderId).createFolder('Teacher_'+id+'_'+Date.now());
 const links=[];
 files.forEach(f=>{if(!['idFile','eduFile','langFile'].includes(f.field)||!/^[-\w.+ ]{1,100}$/.test(f.name||'')||!/^application\/pdf$|^image\/(jpeg|png|webp)$/.test(f.mime||''))throw Error('Unsupported file');const bytes=Utilities.base64Decode(f.data||'');if(bytes.length>8*1024*1024)throw Error('Maximum 8 MB per file');const file=parent.createFile(Utilities.newBlob(bytes,f.mime,f.name));links.push(f.field+': https://drive.google.com/file/d/'+file.getId()+'/view')});return links
}
function ttaBackfillExisting(){const sh=ttaSS_().getSheetByName(TTA_INFO),h=ttaHeaders_(sh);if(!('TeachersID'in h)||!('Status'in h))throw Error('Run ttaSetup first');const data=sh.getDataRange().getDisplayValues();let count=0;for(let i=1;i<data.length;i++){const row=data[i],national=ttaGet_(row,h,'National ID'),id=/^\d{10}$/.test(national)?national.slice(-5):'';if(id&&!ttaGet_(row,h,'TeachersID')){sh.getRange(i+1,h['TeachersID']+1).setNumberFormat('@').setValue(id);count++}if(!ttaGet_(row,h,'RegistrationStatus'))sh.getRange(i+1,h['RegistrationStatus']+1).setValue('APPROVED')}return 'Backfilled IDs: '+count}
function ttaTerms_(id){const teacher=ttaRoster_().filter(x=>ttaRosterHas_(id,x)).map(x=>x.slice(9));const levels=ttaSS_().getSheets().map(x=>x.getName()).filter(x=>/^Levels_\d{3}$/.test(x)).map(x=>x.slice(7)).sort((a,b)=>Number(b)-Number(a));return {courseCurrent:ttaCurrent_(id),course:teacher,reportsCurrent:levels[0]||teacher[0]||'',reports:teacher.filter(x=>levels.includes(x))}}
function ttaSession_(token){if(!token||typeof token!=='string')throw Error('Session required');const sh=ttaSS_().getSheetByName(TTA_SESS),rows=sh.getDataRange().getValues(),hash=ttaDigest_(token);for(let i=rows.length-1;i>=1;i--){if(rows[i][0]!==hash)continue;if(rows[i][4]||new Date(rows[i][3]).getTime()<Date.now())throw Error('Session expired');const id=rows[i][1],email=rows[i][2],f=ttaAssert_(id,email);return {row:i+1,id,email,profile:ttaPublic_(f,id),terms:ttaTerms_(id)}}throw Error('Session not found')}
function ttaCheck(token){const s=ttaSession_(token);return {profile:s.profile,terms:s.terms}}
function ttaLogout(token){if(!token)return {ok:true};const sh=ttaSS_().getSheetByName(TTA_SESS),rows=sh.getDataRange().getDisplayValues(),hash=ttaDigest_(token);for(let i=1;i<rows.length;i++)if(rows[i][0]===hash){sh.getRange(i+1,5).setValue(new Date().toISOString());break}return {ok:true}}
function ttaBridgePage_(){return HtmlService.createTemplateFromFile('TACTIC_Teachers_Bridge').evaluate().setTitle('TACTIC Teachers').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)}
function ttaBridgeCall(action,payload){const p=payload||{};if(action==='requestCode'){if(p.purpose==='signup'&&!/^\d{10}$/.test(String(p.nationalId||'')))throw Error('Invalid National ID');return ttaRequestCode(p.purpose==='signup'?String(p.nationalId).slice(-5):p.teacherId,p.email,p.purpose);}if(action==='login')return ttaVerifyLogin(p.teacherId,p.email,p.code);if(action==='signup')return ttaSignUp(p,p.code);if(action==='check')return ttaCheck(p.token);if(action==='logout')return ttaLogout(p.token);throw Error('Unknown action')}

/** Administrative action: review the applicant and set the status from the Apps Script editor.
 * Do not expose this function through ttaBridgeCall.
 * Approval also requires the teacher to appear in the latest Teachers_<term> roster before login.
 */
function ttaReviewRegistration(teacherId,approve,reviewedBy){
 const id=ttaId_(teacherId);if(!id)throw Error('Invalid teacher ID');
 const f=ttaInfoById_(id);if(!f)throw Error('Teacher not found');
 if(ttaRegistration_(f)!=='PENDING')throw Error('Only pending applications can be reviewed');
 const now=new Date().toISOString();
 ttaSetField_(f,'RegistrationStatus',approve?'APPROVED':'REJECTED');
 ttaSetField_(f,'Status',approve?'ACTIVE':'INACTIVE');
 ttaSetField_(f,'ReviewedAt',now);
 ttaSetField_(f,'ReviewedBy',String(reviewedBy||'ADMIN'));
 ttaSetField_(f,approve?'ApprovedAt':'RejectedAt',now);
 ttaEvent_(id,approve?'REGISTRATION_APPROVED':'REGISTRATION_REJECTED',reviewedBy||'ADMIN','');
 return approve?'APPROVED':'REJECTED';
}
