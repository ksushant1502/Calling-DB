// ===== CONFIG: Supabase connection + business constants (LOBs, keywords, agent names, excluded campaigns) =====
// ===================== SUPABASE CONFIG =====================
const SUPABASE_URL = 'https://knnmfgmmlrcetejaktox.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imtubm1mZ21tbHJjZXRlamFrdG94Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA5ODkxOTcsImV4cCI6MjEwNjU2NTE5N30.tGkJi61ihHHSmgx1GY1yUELwtDrBAZxwK3JYywdg7Fc';
// BUILD MODE: false = anyone with the link can view AND upload (no login). Phone numbers / notes are NOT saved in this mode.
// Set to true once the website is finished and logins are set up (see README, "Turning login on").
// Only the latest 30 days are kept: supabase_keep_30_days.sql deletes older data every night (e.g. on 25 Nov it keeps 25 Oct – 25 Nov).
const KEEP_DAYS = 31;
// Dialer columns NOT kept in the full-row copy (technical IDs / repeated timestamps — nobody reads them). Lower-case.
// Remove a name from this list to start keeping that column.
const RAW_SKIP_COLUMNS = new Set(['telephony_call_sid','call_log_id','agent_id','agent_dial_mode','agent_first_name','agent_last_name',
  'agent_dialled_from','campaign_created_time (ist)','call_priority','vn','call_descriptor','overall_status','agent_answer_delay',
  'call_append_time (ist)','call_assigned_time (ist)','ring_end_time (ist)','talk_end_time (ist)','telephony_call_ended (ist)','call_disposed_time (ist)',
  'customer_ph_number','notes']);   // phone and notes are saved in their own columns already
const REQUIRE_LOGIN = false;   // no login for now (single user). To add login later: run supabase_login_full_details.sql and set this to true
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ===================== CONSTANTS =====================
const NON_CONNECT = ['call not connected','not applicable','call drop','answering machine','agent-nc','customer-nc','dnd-failure','no-disp','agent-cancelled','switched off','invalid number','wrong number','test call','telephony-failure','missed'];
const LOBS = ['Enterprise','Retention','Instamart','YBP','Experience','NCR Churn Survey','CityOps','Incoming','RSA','Other'];
// The campaign types shown across the dashboard (in this order). Each LOB belongs to exactly one type.
const CAMPAIGN_TYPES = [
  {id:'acquisition', label:'New User Acquisition', lobs:['Enterprise','Instamart'], color:'#2f6bff'},
  {id:'retention',   label:'Retention',            lobs:['Retention','YBP'],        color:'#00a3a3'},
  {id:'survey',      label:'Survey Calling',       lobs:['Experience'],             color:'#8a4fd8'},
  {id:'ncrchurn',    label:'NCR Festival Churn Survey', lobs:['NCR Churn Survey'], color:'#a77be6'},
  {id:'city',        label:'City Calling',         lobs:['CityOps'],                color:'#c97a00'},
  {id:'incoming',    label:'Incoming Customer Calls', lobs:['Incoming'],        color:'#d4497a'},
  {id:'rsa',         label:'RSA Desk',             lobs:['RSA'],                    color:'#6f8a1f'},
  {id:'other',       label:'Other',                lobs:['Other'],                  color:'#7a8499'},
];
function campaignTypeOf(lob){ return (CAMPAIGN_TYPES.find(t=>t.lobs.includes(lob)) || CAMPAIGN_TYPES[CAMPAIGN_TYPES.length-1]); }
// The 24 core callers (new user acquisition + survey + retention). Paste their display names here, e.g. ['Anjali Maury','Divya Mishra', ...].
// While this list is empty, every agent is shown.
const CORE_CALLERS = [];
const LOB_CLASS = {Incoming:'type-other',Enterprise:'type-ent',Retention:'type-ret',Instamart:'type-im',YBP:'type-ybp',Experience:'type-exp','NCR Churn Survey':'type-exp',CityOps:'type-other',RSA:'type-other',Other:'type-other'};
const CITIES = ['Bangalore','Mumbai','NCR','Chennai'];
const MISCONDUCT_KEYWORDS = ['abuse','abusive','threat','rude','misbehav','swear','harass','shout','argu'];
const CALLBACK_KEYWORDS = ['callback','call back','follow up','followup'];
const HOT_KEYWORDS = ['interested','intrested','converted','hot lead','ready to buy','wants to','will purchase','hot convert'];
const NEGATION_RE = /\b(not|no|never|isn't|wasn't|won't|don't|doesn't|didn't|n't)\b\s*(\w+\s+){0,2}$/;
function keywordHit(texts, keywords){
  for(const text of texts){
    if(!text) continue;
    for(const kw of keywords){
      let idx = text.indexOf(kw);
      while(idx !== -1){
        const before = text.slice(Math.max(0, idx-25), idx);
        if(!NEGATION_RE.test(before)) return true;
        idx = text.indexOf(kw, idx+1);
      }
    }
  }
  return false;
}
const AGENT_NAME_MAP = {
  'anchal.m':'Anchal Mishra','anjali':'Anjali Maury','aparna':'Aparna Mishra','arti.b':'Arti Bhalavi',
  'darshani':'Darshani Ghodmare','divya.m':'Divya Mishra','jagdeesh':'Jagdeesh Prasad','kalyani.s':'Kalyani Shukla',
  'karishma':'Karishma Mansuri','manish':'Manish Kumar','manish.kumar':'Manish Kumar','pankaj':'Pankaj Baghel',
  'priyanka.p':'Priyanka Pal','rajneesh':'Rajneesh Tiwari','rohit':'Rohit Kumar','sushma.s':'Sushma Sahare',
  'tamanna':'Tamanna Dhurve','kiran':'Kiran K','meenakshi':'Meenakshi Singh','puja':'Puja p','shikha.y':'Shikha Yadav',
  'sushma':'Sushma D','chandani':'Chandani Bano','vikas':'Vikas Agnihotri','krishna':'Krishna RS',
  'jitendra.mishra':'Jitendra Mishra','kratika.shukla':'Kratika Shukla','rajkumar':'Rajkumar'
};
const EXCLUDED_CAMPAIGNS = new Set(['B2B BLR','D2 Extension V1','OYC Pan India Q1','Payment failure Pan India 1','Retention calling V1 Q July','Soft Churn Pan India V1']);
// RSA (customer-support desk) agents — their calls are never saved. Login names, lower-case.
const RSA_AGENTS = new Set(['nishi.m','devraj','joy deb','muskan','rajkamal','mubasheer','kashish','manish','nisha','tanmoy','sashivusan','rohit shekhar','ravindra']);
// Callers who answer the city incoming lines (from the ops sheet). Their calls on the "Incoming Calls" campaign ARE counted,
// tagged with the city of their line. Anyone else on "Incoming Calls" is the RSA desk and is dropped.
const INCOMING_CALLERS = {
  'biswajite':'Bangalore','maghnath':'Bangalore','dhananjai':'Bangalore',   // BLR line  8047169730
  'naved':'Mumbai','sahil':'Mumbai',                                         // BOM line  8047169765
  'pawan':'NCR','ankitsingh':'NCR','rajni':'NCR',                            // DEL-NCR   8047169768
  'aparna':'VN'                                                              // answers every line — city taken from the line number (VN)
};
// City of each incoming line (last 10 digits of the VN column). Lines not listed here get no city.
const INCOMING_LINES = {'8047169730':'Bangalore', '8047169765':'Mumbai', '8047169768':'NCR'};
function incomingLineCity(row){ const vn=String(row['VN']||'').replace(/\D/g,'').slice(-10); return INCOMING_LINES[vn]||''; }
function incomingCity(agentKey, row){
  const c = INCOMING_CALLERS[agentKey];
  if(c!=='VN') return c;
  const vn = String(row['VN']||'').replace(/\D/g,'').slice(-10);
  return INCOMING_LINES[vn] || '';
}
const INCOMING_CAMPAIGN = 'Incoming Calls';
function isRsaAgent(name){ return RSA_AGENTS.has(String(name||'').trim().toLowerCase()); }
// Any call handled as RSA (disposition or form mentions RSA) is dropped, even on a normal campaign.
// Only the word "RSA" counts, in the disposition or the form NAME (e.g. "RSA Form") — a survey that merely ASKS about RSA is kept.
function isRsaRow(row){ return /\brsa\b/i.test(String(row['Disposition']||'')) || /\brsa\b/i.test(String(row['Form_Name']||'')); }
// These names are only excluded from the CAMPAIGN report; in the QUEUE report they are the Retention queues and are kept.
function isExcludedCampaign(name, source){
  const n=String(name||'').trim();
  if(!EXCLUDED_CAMPAIGNS.has(n)) return false;
  return !(source==='queue' && QUEUE_NAMES.has(n));   // the retention queues are only kept for queue reports / conversions
}

// Campaign -> [LOB, city]. city: '' = none, null = take from Custom_Field_1 city code (BLR/DEL/GGN/NOI), 'RAW' = Custom_Field_1 is the city name.
const CAMPAIGN_MAP = {
  // ---- Retention QUEUES (city comes from Custom_Field_1; Payment failure has no city in the file) ----
  "Retention calling V1 Q July": ["Retention",null],
  "Soft Churn Pan India V1": ["Retention",null],
  "OYC Pan India Q1": ["Retention",null],
  "D2 Extension V1": ["Retention",null],
  "Payment failure Pan India 1": ["Retention",""],
  "Instamart WA Attached Token Leads": ["Instamart",""],
  "Instamart Enterprise Leads": ["Instamart",""],
  "Swiggy Merch Manual Campaign NEW MAY 2026": ["Enterprise",""],
  "Swiggy SSU Manual Campaign NEW MAY 2026": ["Enterprise",""],
  "Swiggy Not Connected Leads Reassigned Campaign 17092026": ["Enterprise",""],
  "Blinkit Leads Sep 2026": ["Enterprise",""],
  "Zomato Leads Sep 2026": ["Enterprise",""],
  "Instamart WA Enquiry manual campaign": ["Instamart",""],
  "IM Enterprise August2026": ["Instamart",""],
  "Post Purchase Instamart Calling Leads Updated": ["Instamart",""],
  "Cancelled Bike Swap Tokenunfulfilled automated": ["CityOps",""],
  "Central Team customer feedback Rating Leads automated": ["Experience",""],
  "NCR festival Churn calling": ["NCR Churn Survey","NCR"],
  "NCR festival Churn calling RS": ["NCR Churn Survey","NCR"],
  "NCR festival Churn calling RS Updated": ["NCR Churn Survey",null],
  "NCR Festive churn Second Time 29 Sep": ["NCR Churn Survey",null],
  "NCR Festive churn Third time V3 07 Oct": ["NCR Churn Survey",null],
  "NCR Festive churn Fourth time V4 13 Oct": ["NCR Churn Survey",null],
  "NCR Festive churn Fifth time V5 16 Oct": ["NCR Churn Survey",null],
  "NCR Festive churn Fifth time V5 16 Oct Updated": ["NCR Churn Survey",null],
  "Zomato Leads Oct 2026": ["Enterprise",""],
  "Blinkit Leads Oct 2026": ["Enterprise",""],
  "Unit pricing Survey  BLR": ["Experience",""],
  "Unit pricing Survey BLR": ["Experience",""],
  "FB BLR and DEL Live Manual campaign Updated": ["Enterprise",null],
  "BLR pending users automated": ["CityOps","Bangalore"],
  "BLR unserved users automated": ["CityOps","Bangalore"],
  "Promoter channel Not using Yulu": ["Retention",""],
  "KYC Rejected Central calling": ["Other",""],
  "Soft Churn Renewal calling D1 Pan India New Updated": ["Retention",""],
  "BOM Cluster level calling user cohort automated": ["CityOps","Mumbai"],
  "Soft churn not connected  Updated": ["Retention",""],
  "Custom Dials": ["Other",""],
  "instamart Merchant Store Leads": ["Instamart",""],
  "Grab Leads Manual campaign 08092026": ["Enterprise","RAW"],
  "Instamart No vehicle Eligible Leads": ["Instamart",""],
  "Retention Pending": ["Retention",""],
  "D2 Extension Latest": ["Retention",""],
  // ---- added Dec 2026 (from the 1–5 Dec campaign report) ----
  "Churn Calling NCR OVERALL": ["Retention","NCR"],
  "BLR Churn Users Recall campaign": ["Retention","Bangalore"],
  "50 Percent offer DelNCR": ["Retention","NCR"],
  "BLR softchrun CBD HEBBAL ECITY": ["Retention","Bangalore"],
  "WA chrun users NV Offer Campaign": ["Retention",null],
  "PN chrun users NV Offer Campaign": ["Retention",null],
  "Chennai Launch Offer Campaign": ["Enterprise","Chennai"],
  "Chennai Launch Offer Campaign Not Connected": ["Enterprise","Chennai"],
  "Facebook Leads Campaign Automated": ["Enterprise",null],
  "Unconverted Customer Enquiry": ["Enterprise",""],
  "Fresh Desk Manual Campaign 04112026": ["Enterprise",""],
  "Delivery Partner Instagram08102026": ["Enterprise",""],
  "PN new users NV Offer Campaign": ["Enterprise",null],
  "BOM pending users automated": ["CityOps","Mumbai"],
  "D3 New Users Survey Calling": ["Experience",""],
  "B2B BLR": ["Other",""],
};
// same names with spaces/case ignored, so "Churn Calling NCR  OVERALL" (two spaces) still matches
const normCamp = s=>String(s||'').trim().replace(/\s+/g,' ').toLowerCase();
const CAMPAIGN_MAP_NORM = Object.fromEntries(Object.entries(CAMPAIGN_MAP).map(([k,v])=>[normCamp(k),v]));
const CITY_CODE = {BLR:'Bangalore',DEL:'NCR',GGN:'NCR',NOI:'NCR',HYD:'Hyderabad',BOM:'Mumbai',CCU:'Kolkata',MAA:'Chennai',CHE:'Chennai',PNQ:'Pune',PUN:'Pune'};

// Two kinds of dialer report. Enterprise / Survey / City calls are made through CAMPAIGNS ("calls");
// Retention calls are made through QUEUES ("queue"). Each kind is stored in its own tables so a queue
// upload never overwrites a campaign upload for the same date.
const SOURCES = {
  calls:{ days:'days',       rows:'day_rows',       label:'Campaign report — Enterprise, Survey & Incoming calls' },
  queue:{ days:'queue_days', rows:'queue_day_rows', label:'Retention report — separate file (Queue_Name)' }
};
// Retention queues (names as they appear in the Queue_Name column)
const QUEUE_NAMES = new Set(['Retention calling V1 Q July','Soft Churn Pan India V1','OYC Pan India Q1','D2 Extension V1','Payment failure Pan India 1']);
// Campaigns that are re-launched every month are shown as ONE campaign. Add a line here to merge more.
// The raw name stays in the database; the merge happens when the dashboard shows the data (so old and new uploads match).
const CAMPAIGN_MERGE = [
  { match:/^\s*blinkit\s+leads\b/i, name:'Blinkit Leads', lob:'Enterprise' },
  { match:/^\s*zomato\s+leads\b/i,  name:'Zomato Leads',  lob:'Enterprise' },
];
// Campaigns that stay separate but belong to their own section ("NCR Festival Churn Survey"), whatever type they were uploaded with.
const LOB_RULES = [
  { match:/^\s*ncr\s+festi(val|ve)\s+churn/i, lob:'NCR Churn Survey', city:'NCR' },
];
// In these sections the same customer is called many times. The dashboard counts ONE row per phone number:
// connected beats not connected (then longest talk time, then latest call). Only for these sections a scrambled
// (hashed) phone key is stored, never the number itself.
const DEDUPE_LOBS = ['NCR Churn Survey'];
const PHONE_KEY_SALT = 'yulu-telecalling-2026';
function isDedupeCampaign(name){ return DEDUPE_LOBS.includes(canonLob(name, null)); }
function canonLob(name, lob){
  const r = LOB_RULES.find(x=>x.match.test(String(name||'')));
  if(r) return r.lob;
  const m = CAMPAIGN_MERGE.find(x=>x.match.test(String(name||'')));
  return m && m.lob ? m.lob : lob;
}
// Survey-only calling: these campaigns are NOT counted as conversions (they are called only for survey answers).
const CONVERSION_EXCLUDE = [ /^\s*ncr\s+festi(val|ve)\s+churn/i, /^\s*custom dials\s*$/i, /unit pricing survey/i ];
function isConvExcluded(name){ const n=String(name||''); return CONVERSION_EXCLUDE.some(x=>x.test(n)); }
function canonCampaign(name){
  const n = String(name||'');
  const m = CAMPAIGN_MERGE.find(x=>x.match.test(n));
  return m ? m.name : name;
}
function lookupLobCity(campaign, customField1){
  let e = CAMPAIGN_MAP[campaign] || CAMPAIGN_MAP_NORM[normCamp(campaign)];
  if(!e){ const m = CAMPAIGN_MERGE.find(x=>x.match.test(String(campaign||''))); if(m) e = [m.lob, m.city||'']; }   // new months of a merged campaign need no config change
  if(!e){ const r = LOB_RULES.find(x=>x.match.test(String(campaign||''))); if(r) e = [r.lob, r.city||'']; }
  if(!e) return null;
  let [lob, city] = e;
  if(city===null) city = CITY_CODE[String(customField1||'').trim()] || '';
  else if(city==='RAW') city = String(customField1||'').trim();
  return {lob, city};
}
