import { availability, daysUntil, todayISO, type RichOpportunity, type StudentProfile, type TrackedRecord, type Experience } from "./domain";
import type { DiscoveryFeedback } from "./workspace-events";
import { relatedAreas, opportunityContent } from "./careers";
import { recordedCoverage, recordedSupport, unrecordedAreas } from "./coverage";
import { sourceFreshness } from "./opportunity-repository";
import { matchLocation, readLocation } from "./geo";
export type RecommendationContext={records?:TrackedRecord[];experiences?:Experience[];feedback?:DiscoveryFeedback[]};
export type Match={reasons:string[];checks:string[];conflicts:string[];rank:number;eligible:boolean};
export const varietyReason="A different provider or opportunity type adds variety to your exploration";
export function conciseReason(match:Match){
 const feedback=match.reasons.find(r=>r.startsWith("You asked for more"));
 if(feedback)return feedback.replace(/ · shared .+$/,"")+".";
 const subject=match.reasons.find(r=>r.startsWith("Related to "));
 const interest=match.reasons.find(r=>r.startsWith("Matches your ")&&r.endsWith(" interest"));
 if(subject&&interest)return subject+" and your "+interest.slice("Matches your ".length)+".";
 // Diversification explains ordering rather than fit, so it never stands in for a real reason.
 const concrete=match.reasons.find(r=>r!==varietyReason&&!/^A different provider/.test(r));
 return (subject||interest||match.reasons.find(r=>r.startsWith("Relates to")||r.startsWith("Builds on")||r.startsWith("Connected to"))||concrete||"").replace(/ through .+$/,"");
}
// Stop words carried no meaning but matched almost everything: "I would like to study law
// and become a lawyer" shared "and" with half the catalogue and earned a stated match reason.
// A shared function word is not a connection, so they are removed before matching.
const stopWords=new Set(["and","the","for","with","are","not","but","all","any","can","our","out","its","was","has","have","had","new","use","one","two","get","how","who","via","per","own","set","may","see","way","day","work","people","help","want","would","like","from","they","them","this","that","there","here","what","when","where","which","your","you","their","been","being","into","than","then","also","some","more","most","only","just","over","such","very","will","shall","does","done","each"]);
function words(value:string) {return value.toLowerCase().replace(/mathematics/g,"maths").replace(/computer science/g,"computing").split(/[^a-z0-9]+/).filter(v=>v.length>2&&!stopWords.has(v));}
function overlap(a:string,b:string) {const tokens=words(a);return tokens.some(w=>words(b).includes(w));}
function prepareMatcher(profile:StudentProfile,context:RecommendationContext,today=todayISO()){
 const signals=context.feedback||[],saved=new Map<string,TrackedRecord[]>(),decreased=new Map<string,Experience>();
 for(const record of context.records||[])if(record.intent!=="Maybe"&&!["Not pursuing","Unsuccessful"].includes(record.status)){const sector=record.opportunity.sector,list=saved.get(sector)||[];if(list.length<2)list.push(record);saved.set(sector,list);}
 for(const e of context.experiences||[])if(e.interestChange==="Decreased"&&(e.disliked.trim()||e.careerImpact.trim()))for(const area of e.careerAreas)if(!decreased.has(area))decreased.set(area,e);
 const enjoyed=(context.experiences||[]).filter(e=>e.interestChange==="Increased"&&(e.enjoyed.trim()||e.careerImpact.trim())).map(experience=>({experience,areas:new Set(experience.careerAreas.flatMap(a=>relatedAreas(a).map(v=>v.area)))}));
 const tokens=new Map<string,string[]>(),get=(text:string)=>{let value=tokens.get(text);if(!value){value=words(text);tokens.set(text,value);}return value;};
 const coverage=recordedCoverage(context.experiences||[]);
 return {today: today, direct:new Map(signals.map(f=>[f.opportunityId,f])),more:signals.filter(f=>f.signal==="Show me more like this"),fewer:signals.filter(f=>f.signal==="Show fewer like this"),signals,saved,decreased,enjoyed,careerAreas:relatedAreas([profile.careerInterests,...profile.interests].join(" ")),coverage,unrecorded:new Set(unrecordedAreas(profile,coverage)),overlap:(a:string,b:string)=>{const bs=get(b);return get(a).some(w=>bs.includes(w));}};
}
export function recommendationMatcher(profile:StudentProfile,context:RecommendationContext={},today=todayISO()){
 const prepared=prepareMatcher(profile,context,today);return (item:RichOpportunity)=>matchOpportunity(item,profile,context,today,prepared);
}
export function matchOpportunity(item:RichOpportunity,profile:StudentProfile,context:RecommendationContext={},today=todayISO(),prepared=prepareMatcher(profile,context,today)):Match {
 const reasons:string[]=[],checks:string[]=[],conflicts:string[]=[];let rank=0;
 const content=opportunityContent(item),itemAreas=relatedAreas(content),relatedOverlap=prepared.overlap;
 const signals=prepared.signals;
 const direct=prepared.direct.get(item.id);
 if(direct?.signal==="Interested"){rank+=3;reasons.push("You marked this opportunity Interested");}
 if(direct?.signal==="Maybe"){rank-=1;checks.push("You marked this as Maybe");}
 if(direct?.signal==="Show fewer like this"){rank-=4;checks.push("Lower because you asked for fewer like this opportunity");}
 if(direct?.signal==="Show me more like this"){rank+=2;reasons.push("You asked for more like this opportunity");}
 const more=prepared.more.filter(f=>f.opportunityId!==item.id&&(f.sector===item.sector||f.provider===item.provider)).slice(-2);
 for(const f of more){rank+=2;reasons.push("You asked for more like "+f.title+" · shared "+(f.provider===item.provider?"provider":"sector"));}
 const fewer=prepared.fewer.filter(f=>f.opportunityId!==item.id&&(f.sector===item.sector||f.provider===item.provider)).slice(-2);
 for(const f of fewer){rank-=2;checks.push("Lower in your feed because you asked for fewer like "+f.title);}
 if(["Not for me","Already done something similar"].includes(direct?.signal||""))checks.push("Hidden from your personalised feed by your explicit feedback");
 if(item.wideningParticipation!=="Not stated"||item.category==="Widening participation")checks.push("Widening-participation criteria apply; check the provider");
 if(item.geography==="Not stated"&&item.format!=="Virtual")checks.push("Geographic eligibility unclear");
 if(!item.deadlineDate&&item.applicationState!=="Rolling")checks.push("Application window not yet confirmed");
 const careerAreas=prepared.careerAreas;
 const related=careerAreas.filter(a=>itemAreas.some(b=>b.area===a.area)||a.area==="Medicine"&&item.subjects.some(s=>/biology|chemistry/i.test(s))||a.area==="Engineering"&&item.subjects.some(s=>/physics|maths|mathematics|computing|design/i.test(s)));
 for(const area of related){reasons.push("Connected to your interest in "+area.area.toLowerCase()+" through "+(item.subSector!=="Not stated"?item.subSector:item.sector).toLowerCase());rank+=profile.direction==="Exploring"?3:2;}
 const saved=prepared.saved.get(item.sector)?.find(r=>r.opportunity.id!==item.id);
 if(saved){reasons.push("In the same sector as "+saved.opportunity.title+", which you saved");rank+=2;}
 const completed=prepared.enjoyed.find(e=>itemAreas.some(area=>e.areas.has(area.area)))?.experience;
 if(completed){reasons.push("Builds on "+completed.name+", where you recorded increased interest");rank+=2;}
 const support=recordedSupport(item,prepared.coverage);
 if(support.length){const top=support[0];reasons.push("Builds on "+top.experiences+" experience"+(top.experiences===1?"":"s")+" you have recorded in "+top.area.toLowerCase());rank+=2;}
 const gap=itemAreas.map(area=>area.area).find(area=>prepared.unrecorded.has(area));
 if(gap)checks.push("You have not recorded an example in "+gap.toLowerCase()+" yet — this could be a way to start");
 const decreased=prepared.decreased.get(item.sector);
 if(decreased){rank-=2;checks.push("Lower after you recorded decreased interest in "+decreased.name);}
 const similarDone=signals.find(f=>f.signal==="Already done something similar"&&f.opportunityId!==item.id&&f.provider===item.provider&&f.category===item.category);
 if(similarDone){rank--;checks.push("Same provider and type as "+similarDone.title+", which you marked already done something similar");}
 if(profile.interests.some(s=>s===item.sector||relatedOverlap(s,item.sector))){reasons.push("Matches your "+item.sector.toLowerCase()+" interest");rank+=4;}
 if(profile.careerInterests&&relatedOverlap(profile.careerInterests,content)){reasons.push("Relates to the career you want to explore");rank+=profile.direction==="Targeting a field"?7:4;}
 if(profile.outsideInterests&&relatedOverlap(profile.outsideInterests,content)){reasons.push("Connects with your interests outside school");rank++;}
 const subjects=profile.subjects.filter(subject=>item.subjects.some(s=>relatedOverlap(subject,s)));
 if(subjects.length){reasons.push("Related to "+subjects.join(" and "));rank+=3;}
 if(profile.preferredTypes.includes(item.category)){reasons.push("One of your preferred opportunity types");rank+=2;}
 if(profile.format!=="Any"&&profile.format!=="Not stated"){
  if(item.format===profile.format || item.format==="Hybrid"){reasons.push("Fits your "+profile.format.toLowerCase()+" preference");rank+=2;}
  else if(item.format!=="Not stated")conflicts.push("Format differs from your preference");
  else checks.push("Delivery format is not stated");
 }
 if(profile.duration!=="Any"){if(profile.duration===item.durationBand){reasons.push("Fits your preferred time commitment");rank++;}else if(item.durationBand==="Not stated")checks.push("Time commitment needs checking");}
 const age=Number(profile.age);
 if(profile.age){
  if(item.minAge===undefined&&item.maxAge===undefined)checks.push("Age requirement is not clearly stated");
  else if((item.minAge!==undefined&&age<item.minAge)||(item.maxAge!==undefined&&age>item.maxAge))conflicts.push("Outside the published age band");
  else {reasons.push("Your age is within the published band; check the age-at-start rule");rank++;}
 }
 if(item.years.length&&/^(Year [0-9]+|S[56])/.test(profile.year)){
  if(item.years.includes(profile.year)){reasons.push("Your school year is listed; check regional equivalents");rank++;}
  else{
   const convention=/^S[56]/.test(profile.year)?"S":"Year",uses=new Set(item.years.map(y=>/^S[56]/.test(y)?"S":"Year"));
   if(uses.has(convention))conflicts.push("Your school year is not listed");
   else checks.push("School year is listed as "+item.years.join(", ")+"; regional naming differs, so check whether it includes your year");
  }
 }else if(profile.configured&&!item.years.length)checks.push("School year eligibility is not stated");
 if(item.format!=="Virtual"&&profile.location){
  const verdict=matchLocation(readLocation(item.location),profile.location);
  if(verdict==="here"||verdict==="region"){reasons.push(verdict==="here"?"In the place you named":"Somewhere in your region");rank+=2;}
  else if(profile.travel==="Local only"&&verdict==="elsewhere")conflicts.push("Travel area needs checking");
  else checks.push("Check the journey and geographic restrictions");
 }
 if(item.geography!=="Not stated"||item.subjectRequirements!=="Not stated")checks.push("Check all subject, location and additional eligibility criteria");
 if(item.sourceKind==="Directory")checks.push("Choose a specific programme from this directory");
 if(item.source!=="catalogue")checks.push("Details have not been checked by SixthStep");
 const freshness=sourceFreshness(item,prepared.today);if(item.source==="catalogue"&&(freshness.stale||freshness.state==="Unknown")){checks.push("Source may be stale; verify current criteria and dates");rank--;}
 const deadline=daysUntil(item.deadlineDate,prepared.today);
 // Urgency is not a fit reason. A deadline worth acting on earns a small boost; one that is
 // almost gone becomes a check, because a sixth-form student cannot apply overnight.
 if(deadline!==null&&deadline>=0&&deadline<=30){
  if(deadline<8)checks.push("Recorded applications close in "+deadline+" day"+(deadline===1?"":"s")+" — very little time to apply");
  else{reasons.push("Recorded applications close in "+deadline+" days");rank++;}
 }
 const state=availability(item,prepared.today);
 if(state==="Closed")conflicts.push("Applications are closed / the published deadline has passed");
 else if(state==="Not yet open")checks.push("Applications have not opened yet — check the stated opening date");
 return {reasons:[...new Set(reasons)],checks:[...new Set(checks)],conflicts,rank,eligible:!conflicts.some(c=>/age band|school year|closed/.test(c))};
}
export function recommendations(items:RichOpportunity[],profile:StudentProfile,exclude:string[]=[],context:RecommendationContext={},today=todayISO()) {
 const match=recommendationMatcher(profile,context,today),excluded=new Set(exclude),hidden=new Set((context.feedback||[]).filter(f=>["Not for me","Already done something similar"].includes(f.signal)).map(f=>f.opportunityId));
 const ranked=items.map(item=>({item,match:match(item)})).filter(v=>v.match.eligible&&v.match.rank>=3&&v.item.sourceKind==="Programme"&&!excluded.has(v.item.id)&&!hidden.has(v.item.id))
 .sort((a,b)=>b.match.rank-a.match.rank||a.item.title.localeCompare(b.item.title));
 return diversifyRecommendations(ranked,profile.direction);
}
export function diversifyRecommendations(ranked:{item:RichOpportunity;match:Match}[],direction:StudentProfile["direction"]="Exploring"){
 const pool=[...ranked],result:typeof ranked=[],providers=new Map<string,number>(),types=new Map<string,number>();
 // Diversify the visible feed, not eligibility or the underlying connection score.
 while(pool.length&&result.length<12){
  const value=(v:typeof ranked[number])=>v.match.rank-(providers.get(v.item.provider)||0)*(direction==="Exploring"?3:1)-(types.get(v.item.category)||0)*(direction==="Exploring"?1:0);
  let index=0;for(let i=1;i<pool.length;i++)if(value(pool[i])>value(pool[index]))index=i;
  const [chosen]=pool.splice(index,1),next={...chosen,match:index>0&&direction==="Exploring"?{...chosen.match,reasons:[...chosen.match.reasons,varietyReason]}:chosen.match};
  providers.set(next.item.provider,(providers.get(next.item.provider)||0)+1);types.set(next.item.category,(types.get(next.item.category)||0)+1);result.push(next);
 }
 return [...result,...pool];
}
export type FinderFilters={query:string;sector:string;category:string;format:string;age:string;year:string;subject:string;free:boolean;open:boolean;deadline:string;duration:string;location:string;includeUnplaced:boolean;provider:string;verified:boolean};
export const defaultFilters:FinderFilters={query:"",sector:"All sectors",category:"Any",format:"Any",age:"",year:"Any",subject:"",free:false,open:false,deadline:"Any",duration:"Any",location:"",includeUnplaced:false,provider:"Any",verified:false};
export type LocationCoverage={near:number;online:number;unplaced:number;elsewhere:number};
// A location filter hides opportunities it cannot judge. This reports that instead of letting
// the count silently imply they were considered and rejected.
export function locationCoverage(items:RichOpportunity[],location:string):LocationCoverage {
 const coverage:LocationCoverage={near:0,online:0,unplaced:0,elsewhere:0};
 if(!location.trim())return coverage;
 for(const item of items){
  const verdict=matchLocation(readLocation(item.location),location);
  if(verdict==="here"||verdict==="region")coverage.near++;
  else if(verdict==="remote")coverage.online++;
  else if(verdict==="unknown")coverage.unplaced++;
  else coverage.elsewhere++;
 }
 return coverage;
}
export function discover(items:RichOpportunity[],filters:FinderFilters,today?:string) {
 return items.filter(item=>{
  const searchable=[item.title,item.provider,item.description,item.sector,...item.tags,...item.subjects].join(" ").toLowerCase();
  // Words, not substrings: "IT" used to match every record with "it" or "with" in it.
 const queryWords=filters.query?filters.query.toLowerCase().split(/[^a-z0-9+#]+/).filter(Boolean):[];
 if(queryWords.length){const words=searchable.split(/[^a-z0-9+#]+/);if(!queryWords.every(t=>t.length<3?words.includes(t):words.some(w=>w.startsWith(t))))return false;}
  if(filters.sector!=="All sectors"&&item.sector!==filters.sector)return false;
  if(filters.category!=="Any"&&item.category!==filters.category)return false;
  if(filters.format!=="Any"&&item.format!==filters.format)return false;
  if(filters.year!=="Any"&&!item.years.includes(filters.year))return false;
  if(filters.subject&&!item.subjects.some(s=>overlap(filters.subject,s)))return false;
  if(filters.provider!=="Any"&&item.provider!==filters.provider)return false;
  if(filters.free&&item.cost!=="Free")return false;
  if(filters.open&&!["Open","Rolling"].includes(availability(item,today)))return false;
  if(filters.duration!=="Any"&&item.durationBand!==filters.duration)return false;
  // An opportunity whose place cannot be resolved is kept only when the student asks for it.
  if(filters.location){const verdict=matchLocation(readLocation(item.location),filters.location);if(verdict==="elsewhere"||(verdict==="unknown"&&!filters.includeUnplaced))return false;}
  if(filters.verified&&(item.source!=="catalogue"||item.sourceKind!=="Programme"))return false;
  if(filters.age){
   const age=Number(filters.age);
   // A verified eligibility filter excludes unknown age bands.
   if(item.minAge===undefined&&item.maxAge===undefined)return false;
   if(item.minAge!==undefined&&age<item.minAge||item.maxAge!==undefined&&age>item.maxAge)return false;
  }
  const days=daysUntil(item.deadlineDate,today);
  if(filters.deadline==="Next 7 days"&&(days===null||days<0||days>7))return false;
  if(filters.deadline==="Next 30 days"&&(days===null||days<0||days>30))return false;
  if(filters.deadline==="No fixed deadline"&&item.deadlineDate)return false;
  if(filters.deadline==="Deadline passed"&&(days===null||days>=0))return false;
  return true;
 });
}
export function deadlineOrder(a:RichOpportunity,b:RichOpportunity) {
 return (a.deadlineDate||"9999").localeCompare(b.deadlineDate||"9999");
}
export function discoverySections(items:RichOpportunity[],profile:StudentProfile,records:TrackedRecord[],today?:string,experiences:Experience[]=[],feedback:DiscoveryFeedback[]=[]) {
 const sections:{title:string;description:string;items:RichOpportunity[]}[]=[];
 items=items.filter(i=>!feedback.some(f=>f.opportunityId===i.id&&["Not for me","Already done something similar"].includes(f.signal)));
 const matches=recommendations(items,profile,records.map(r=>r.opportunity.id),{records,experiences,feedback},today);
 const recommended=matches.slice(0,3).map(v=>v.item);
 if(recommended.length>=2)sections.push({title:"Recommended for you",description:"Based on your interests, subjects and preferences. Always check the full criteria.",items:recommended});
 const add=(title:string,description:string,list:RichOpportunity[])=>{if(list.length>=2)sections.push({title,description,items:list.slice(0,3)});};
 add("Closing soon","Published deadlines within the next 30 days.",items.filter(i=>{const d=daysUntil(i.deadlineDate,today);return i.sourceKind==="Programme"&&d!==null&&d>=0&&d<=30&&availability(i,today)!=="Closed";}).sort(deadlineOrder));
 add("Virtual opportunities","Explore from wherever you are.",items.filter(i=>i.format==="Virtual"&&i.sourceKind==="Programme"&&availability(i,today)!=="Closed"));
 add("Related to your subjects","A starting point for going beyond the syllabus.",items.filter(i=>profile.subjects.some(s=>i.subjects.some(v=>overlap(s,v)))&&i.sourceKind==="Programme"&&availability(i,today)!=="Closed"));
 if(profile.interests.length)add("Explore something different","Try an interest outside your usual sectors.",items.filter(i=>!profile.interests.includes(i.sector)&&i.sector!=="Explore careers"&&i.sourceKind==="Programme"&&availability(i,today)!=="Closed"));
 // Source-check dates are not publication dates: never label rechecked records as new.
 add("New opportunities","Recently added to the collection, not necessarily recently launched.",items.filter(i=>{const d=daysUntil(i.addedAt,today);return !!i.addedAt&&d!==null&&d<=0&&d>=-30&&i.sourceKind==="Programme";}));
 const available=items.filter(i=>i.sourceKind==="Programme"&&availability(i,today)!=="Closed");
  if(profile.location)add("Local opportunities","Matches your stated town or region; check the actual journey.",available.filter(i=>{const verdict=matchLocation(readLocation(i.location),profile.location);return verdict==="here"||verdict==="region";}));
 add("Medicine and healthcare","Explore healthcare, clinical and biomedical connections.",available.filter(i=>relatedAreas(opportunityContent(i)).some(a=>a.area==="Medicine")));
 add("Engineering and technology","Design, engineering and computing possibilities.",available.filter(i=>["Engineering","Technology"].includes(i.sector)));
 add("Science and research","Try research and scientific challenges.",available.filter(i=>i.sector==="Science & research"));
 for(const [title,types] of [["University outreach",["University outreach","Widening participation"]],["Summer schools",["Summer school"]],["Competitions and academic challenges",["Competition"]],["Work experience",["Work experience","Virtual work experience","Job simulation","Research placement"]],["Employer insight programmes",["Employer insight","Apprenticeship insight"]]] as [string,string[]][])add(title,"Source-linked possibilities; full criteria still apply.",available.filter(i=>types.includes(i.category)));
 add("Applications opening soon","A stated full opening date falls within the next 30 days. Check the provider before applying.",available.filter(i=>{const d=daysUntil(i.openingDate,today);return d!==null&&d>=0&&d<=30;}));
 add("Applications not yet open","No opening countdown is shown when the exact date is not stated.",available.filter(i=>availability(i,today)==="Not yet open"));
 add("Worth applying for soon","Explained matches with a published deadline in the next 30 days; check all criteria first.",matches.filter(v=>{const d=daysUntil(v.item.deadlineDate,today);return d!==null&&d>=0&&d<=30;}).map(v=>v.item));
 add("Based on experiences you enjoyed","Uses only your recorded increased interest and personal notes.",matches.filter(v=>v.match.reasons.some(r=>r.includes("recorded increased interest"))).map(v=>v.item));
 add("Explore something adjacent","Related fields are possibilities to explore, not a career decision.",matches.filter(v=>v.match.reasons.some(r=>r.startsWith("Connected to"))&&!profile.interests.includes(v.item.sector)).map(v=>v.item));
 add("Short opportunities","Published commitments of a few hours or up to three days.",available.filter(i=>["A few hours","1–3 days"].includes(i.durationBand)));
 add("Longer programmes","Published multi-week or sustained commitments.",available.filter(i=>["Several weeks","Longer programme"].includes(i.durationBand)));
 add("Competitive opportunities","Published competition or selection process; no acceptance prediction.",available.filter(i=>i.category==="Competition"||i.selection!=="Not stated"));
 add("Opportunities you may have overlooked","Not saved or given feedback, with at least one explained connection.",matches.filter(v=>!feedback.some(f=>f.opportunityId===v.item.id)).slice(3).map(v=>v.item));
 add("Provider directories","Search individual programmes on these sources; directory-level details are not programme eligibility.",items.filter(i=>i.sourceKind==="Directory"));
 return sections;
}
