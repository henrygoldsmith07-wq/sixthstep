"use client";
import { useEffect, useMemo, useRef, useId } from "react";
import { Bookmark, ArrowUpRight, X, CircleHelp, MapPin, Clock3, CheckCircle2, Sparkles, ExternalLink, Plus } from "lucide-react";
import { deadlineLabel, daysUntil, availability, dateLabel, type RichOpportunity } from "@/lib/domain";
import { deadlineIntelligence } from "@/lib/intelligence";
import { recordedCoverage, recordedSupport } from "@/lib/coverage";
import { lifecycleLabel, shortlistPatch } from "@/lib/lifecycle";
import { sourceFacts, sourceFreshness } from "@/lib/opportunity-repository";
import { feedbackSignals } from "@/lib/workspace-events";
import { matchOpportunity, conciseReason, recommendationMatcher } from "@/lib/recommendations";
import { useWorkspace } from "./workspace-context";
import { safeHref, Lines, Notice } from "./shared";
const themes:Record<string,string>={"Technology":"lavender","Engineering":"sage","Healthcare":"pink","Business & finance":"sand","Law":"blue","Creative & media":"peach","Science & research":"sage","Humanities & social sciences":"sand"};
export function SourceBadge({item}:{item:RichOpportunity}){
 const checked=item.source==="catalogue"&&item.sourceKind==="Programme";
 const freshness=sourceFreshness(item);
 const plain=checked&&freshness.state==="Checked";
 const label=checked?(freshness.state==="Unknown"?"Source date unknown":freshness.stale?"Source checked · stale":"Source checked"):item.source==="web"?(item.sourceKind==="Directory"?"Web directory · unverified":"Web result · unverified"):item.source==="imported"?"Imported · review details":item.sourceKind==="Directory"?"Provider directory":"Your own record";
 return <span title={item.source==="catalogue"?"Reviewed by SixthStep · "+(item.checkedAt?dateLabel(item.checkedAt.slice(0,10)):"check date unknown")+" · "+freshness.label:"Details need your review; this is not SixthStep verification."} className={"source-badge "+(plain?"checked plain":checked?"checked":item.sourceKind==="Directory"&&item.source==="catalogue"?"directory":"unverified")}>{!plain&&(checked?<CheckCircle2 size={12}/>:<CircleHelp size={12}/>)} {label}</span>;
}
export function Fit({item,compact=false}:{item:RichOpportunity;compact?:boolean}){
 const {data}=useWorkspace(),match=matchOpportunity(item,data.profile,{records:data.records,experiences:data.experiences,feedback:data.feedback});
 if(!data.profile.configured)return null;
 return <div className="fit-reasons">{!compact&&match.reasons.length>0&&<h3>Why this may suit you</h3>}{match.reasons.length>0&&<p className="match-note"><Sparkles size={13}/>{compact?conciseReason(match):"Related to your preferences: "+match.reasons.join("; ")+ "."}</p>}
 {!compact&&[...match.conflicts,...match.checks].length>0&&<h3>Check before applying</h3>}{!compact&&[...match.conflicts,...match.checks].map((check,i)=><p className="fit-check" key={i}><CircleHelp size={13}/>{check}</p>)}
 </div>;
}
export function OpportunityCard({item,onOpen,compare,onCompare}:{item:RichOpportunity;onOpen:()=>void;compare?:boolean;onCompare?:()=>void}){
 const feedbackId=useId();
 const {data,save,updateRecord,setActiveRecord,navigate,setFeedback}=useWorkspace(),record=data.records.find(r=>r.opportunity.id===item.id),saved=!!record;
 const days=daysUntil(item.deadlineDate),state=availability(item);
 return <article className={"opportunity-card "+(themes[item.sector]||"sage")}>
 <div className="card-top"><SourceBadge item={item}/><button className={"icon-button bookmark-button "+(saved?"is-saved":"")} aria-label={(saved?"Open saved ":"Save ")+item.title} aria-pressed={saved} onClick={()=>{if(saved){setActiveRecord(item.id);navigate("saved");}else save(item);}}><Bookmark size={18} fill={saved?"currentColor":"none"}/></button></div>
 <p className="provider-name">{item.provider}</p><button className="card-title" onClick={onOpen}><h3>{item.title}</h3></button>
 <p className="card-description">{item.description}</p><div className="card-meta"><span><MapPin size={13}/>{item.format==="Virtual"?"Virtual":item.location}</span><span><Clock3 size={13}/>{item.duration}</span></div>
<Fit item={item} compact/>{item.source==="web"&&<p className="fine-print">{item.resultKind||"Unclassified"} · {item.authority||"Other source"}</p>}
 {item.deadlineDate&&<p className={"deadline-note "+(days!==null&&days>=0&&days<=30?"soon":days!==null&&days<0?"past":"")}>{days!==null&&days>=0&&days<=30?"Closing soon · ":""}{deadlineLabel(item.deadlineDate)}</p>}
 {state==="Open"?null:<p className="fine-print">Applications: {state==="Unknown"?"the provider has not said whether it is open — check with them":state==="Rolling"?"rolling, so check when you can apply":state.toLowerCase()}</p>}
 <details className="card-checks"><summary>Eligibility & source</summary> <dl className="opportunity-facts"><div><dt>Sector</dt><dd>{item.sector}</dd></div><div><dt>Years / age</dt><dd>{item.years.join(", ")||"Year not stated"} · {item.minAge!==undefined||item.maxAge!==undefined?(item.minAge??"?")+"–"+(item.maxAge??"?"):"Age not stated"}</dd></div><div><dt>Cost / delivery</dt><dd>{item.cost} · {item.format}</dd></div><div><dt>Applications</dt><dd>{state==="Unknown"?"Check source":state} · {deadlineIntelligence(item).kind}</dd></div></dl><p>{item.eligibility}</p><p>{item.subjectRequirements}</p><p>Checked: {item.checkedAt?dateLabel(item.checkedAt.slice(0,10)):"Not checked by SixthStep"}{deadlineIntelligence(item).stale?" · Possibly stale":""}</p><p>{matchOpportunity(item,data.profile).checks.join("; ")||"Read the full provider criteria before applying."}</p></details><div className="card-bottom"><span className="type-tag">{item.category}{record?" · "+lifecycleLabel(record):""}</span><div className="card-controls">{shortlistPatch(record).intent?<button className="inline-link" aria-label={"Shortlist "+item.title} onClick={()=>{if(!saved)save(item);updateRecord(item.id,shortlistPatch(record));}}>Shortlist</button>:<button className="inline-link" onClick={()=>{setActiveRecord(item.id);navigate("saved");}}>Open application</button>}{onCompare&&<button className="compare-toggle" aria-pressed={compare} onClick={onCompare} aria-label={"Compare "+item.title}>{compare?"Selected":"Compare"}</button>}<button className="card-link" onClick={onOpen} aria-label={"View details: "+item.title}>View details <ArrowUpRight size={16}/></button></div></div><details className="feedback-controls"><summary>Your feedback: {data.feedback.find(f=>f.opportunityId===item.id)?.signal||"Improve my feed"}</summary><label className="sr-only" htmlFor={feedbackId}>Feedback for {item.title}</label><select id={feedbackId} className="text-input" value={data.feedback.find(f=>f.opportunityId===item.id)?.signal||""} onChange={e=>setFeedback(item,e.target.value as typeof feedbackSignals[number]||null)}><option value="">No feedback</option>{feedbackSignals.map(signal=><option key={signal}>{signal}</option>)}</select><p className="fine-print">Your stated choices affect ordering. They do not change eligibility or your saved applications.</p></details>
 </article>;
}
export function OpportunityDialog({item,onClose}:{item:RichOpportunity|null;onClose:()=>void}){
 const titleId=useId(),ref=useRef<HTMLDialogElement>(null),{save,data,startImport}=useWorkspace();
 useEffect(()=>{const dialog=ref.current,trigger=document.activeElement instanceof HTMLElement?document.activeElement:null;if(item&&!dialog?.open)dialog?.showModal();return()=>{dialog?.close();if(trigger?.isConnected)trigger.focus();};},[item?.id]);
 return <dialog ref={ref} aria-labelledby={titleId} className="opportunity-dialog" onCancel={onClose} onClick={e=>{if(e.target===ref.current)onClose();}}>
 {item&&<div className="dialog-content"><button className="icon-button close-dialog" aria-label="Close details" onClick={onClose}><X size={21}/></button><SourceBadge item={item}/><p className="provider-name">{item.provider}</p><h2 id={titleId}>{item.title}</h2><p className="dialog-description">{item.description}</p>
 {item.sourceKind==="Directory"&&<Notice>This is a directory, not a single placement. Choose a programme on the provider website.</Notice>}
 {item.source==="web"&&<Notice>This result has not been checked by SixthStep. Open the source or import it for editable extraction. Age suitability and availability are not verified.</Notice>}
 {item.source==="catalogue"&&<p className="fine-print">Source details checked {dateLabel(item.checkedAt.slice(0,10))}. This does not guarantee eligibility or current availability.</p>}
 <Fit item={item}/>
 <dl className="details-grid">{[
 ["Type",item.category],["Sector",item.sector+" · "+item.subSector],["Format",item.format],["Location",item.location],
 ["Eligibility",item.eligibility],["Age",item.minAge!==undefined||item.maxAge!==undefined?(item.minAge??"Not stated")+"–"+(item.maxAge??"no upper limit stated"):"Not stated"],
 ["School years",item.years.join(", ")||"Not stated"],["Relevant subjects",item.subjects.join(", ")||"Not stated"],["Subject requirements",item.subjectRequirements],["Geographic restrictions",item.geography],
 ["Widening-participation criteria",item.wideningParticipation],["Application requirements",item.applicationRequirements.join("; ")||"Not stated"],["Career areas",item.careerAreas.join(", ")||"Not stated"],["Cost",item.cost],["Duration",item.duration],["Start date",dateLabel(item.startDate)],
 ["Deadline",item.deadlineDate?dateLabel(item.deadlineDate)+" · "+item.deadline:item.deadline],
 ["Applications",availability(item)],["Application opening",item.openingDate?dateLabel(item.openingDate):item.openingPeriod||"Not stated"],["Expected closing period",item.closingPeriod||"Not stated"],["Certificate",item.certificate],["Selection",item.selection]
 ].map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
 <Lines title="What you could do" items={item.activities}/><Lines title="Skills to explore" items={item.skills}/>
 {deadlineIntelligence(item).stale&&<Notice>Source has not been checked recently. Verify current availability, dates and eligibility.</Notice>}{item.unconfirmed.length>0&&<Notice>Unconfirmed: {item.unconfirmed.join("; ")}</Notice>}
 <div className="dialog-actions">{safeHref(item.url)&&<a className="button primary" href={safeHref(item.url)} target="_blank" rel="noreferrer">Visit provider <ExternalLink size={15}/></a>}<button className="button secondary" disabled={data.records.some(r=>r.opportunity.id===item.id)} onClick={()=>save(item)}><Bookmark size={15}/>{data.records.some(r=>r.opportunity.id===item.id)?"Saved":"Save opportunity"}</button><button className="button text-button" onClick={()=>{startImport(item.url);onClose();}}><Plus size={15}/>Import / review page</button></div>
 <details className="setup-details"><summary>Sources and uncertainty</summary><dl className="source-facts">{sourceFacts(item).map(f=><div key={f.field}><dt>{f.field} · {f.state}</dt><dd>{f.value}</dd></div>)}</dl>{(item.sourceUrls.length?item.sourceUrls:[item.url]).filter(u=>safeHref(u)).map(u=><p key={u}><a href={safeHref(u)} target="_blank" rel="noreferrer">{new URL(u).hostname} <ExternalLink size={12}/></a></p>)}<p>Unknown facts stay “Not stated”. Activities and skills describe the programme; they are not achievements you can claim before completing it.</p></details></div>}
 </dialog>;
}
export function Comparison({items,onClose}:{items:RichOpportunity[];onClose:()=>void}){
 const ref=useRef<HTMLDialogElement>(null),{data,save,updateRecord,toast}=useWorkspace();
 useEffect(()=>{const previous=document.activeElement;ref.current?.showModal();return()=>{if(previous instanceof HTMLElement&&previous.isConnected)previous.focus();};},[]);
 // One prepared matcher and one coverage pass for the whole table, rather than a full
 // match recomputed inside every cell on every render.
 const match=useMemo(()=>recommendationMatcher(data.profile,{records:data.records,experiences:data.experiences,feedback:data.feedback}),[data.profile,data.records,data.experiences,data.feedback]);
 const coverage=useMemo(()=>recordedCoverage(data.experiences),[data.experiences]);
 const fits=useMemo(()=>new Map(items.map(i=>[i.id,match(i)])),[items,match]);
 const fit=(item:RichOpportunity)=>fits.get(item.id)!;
 const summary=(item:RichOpportunity)=>{const m=fit(item),open=[...m.conflicts,...m.checks].length;return (conciseReason(m)||"No clear connection recorded")+(open?" · "+open+" to check":" · no recorded checks");};
 const fields:[string,(item:RichOpportunity)=>string][]=[
 ["Provider",i=>i.provider],["Type",i=>i.category],["Sector",i=>i.sector],["Location",i=>i.location],["Format",i=>i.format],["Duration",i=>i.duration],
 ["Eligibility",i=>i.eligibility],["Cost",i=>i.cost],["Deadline",i=>i.deadlineDate?dateLabel(i.deadlineDate):i.deadline],["Time left",i=>deadlineLabel(i.deadlineDate,i.deadline)],
 ["Selection process",i=>i.selection],["Relevant subjects",i=>i.subjects.join("; ")||"Not stated"],["Time commitment",i=>i.durationBand],["Applications",i=>availability(i)+" · "+deadlineIntelligence(i).kind],["Checks",i=>{const m=fit(i);return [...m.conflicts,...m.checks,...i.unconfirmed].join("; ")||"Check all provider criteria";}],["Activities",i=>i.activities.join("; ")||"Not stated"],["Skills",i=>i.skills.join("; ")||"Not stated"],
 ["Evidence you already hold",i=>{const support=recordedSupport(i,coverage);return support.length?support.map(s=>s.experiences+" recorded in "+s.area).join("; "):"Nothing recorded in these areas yet";}],
 ["Your fit",i=>{const m=fit(i);return [...m.reasons,...m.conflicts,...m.checks].join("; ")||"Set your profile to see relevant connections";}]
 ];
 return <dialog ref={ref} aria-label="Compare your possibilities" className="comparison-dialog" onCancel={onClose}><div className="dialog-content"><button className="icon-button close-dialog" aria-label="Close comparison" onClick={onClose}><X/></button><h2>Compare your possibilities</h2><p className="card-intro">Look at the trade-offs. Rows with different values are highlighted; there is no winner. Check original sources before deciding.</p><button className="button primary" onClick={()=>{for(const item of items){save(item);updateRecord(item.id,shortlistPatch(data.records.find(r=>r.opportunity.id===item.id)));}toast("Selected opportunities saved. Active applications keep their stage.");}}>Save this shortlist</button><div className="table-scroll comparison-scroll" tabIndex={0} aria-label="Opportunity comparison table"><table className="comparison-table"><caption className="sr-only">Side-by-side opportunity comparison</caption><thead><tr><th scope="col">Detail</th>{items.map(i=><th scope="col" key={i.id}>{i.title}<SourceBadge item={i}/>{data.profile.configured?<p className="fit-summary">{summary(i)}</p>:null}</th>)}</tr></thead><tbody>{fields.map(([label,get])=><tr key={label} className={new Set(items.map(get)).size>1?"comparison-difference":""}><th scope="row">{label}</th>{items.map(i=><td key={i.id}>{get(i)}</td>)}</tr>)}<tr><th scope="row">Next step</th>{items.map(i=><td key={i.id}><button className="button secondary" disabled={data.records.some(r=>r.opportunity.id===i.id)} onClick={()=>save(i)}>{data.records.some(r=>r.opportunity.id===i.id)?"Saved":"Save opportunity"}</button></td>)}</tr></tbody></table></div><div className="mobile-comparison" aria-label="Compared opportunities">{items.map(item=><section key={item.id} className="mobile-comparison-item"><h3>{item.title}</h3><SourceBadge item={item}/>{data.profile.configured?<p className="fit-summary">{summary(item)}</p>:null}<dl>{fields.slice(0,9).map(([label,get])=><div key={label}><dt>{label}</dt><dd>{get(item)}</dd></div>)}</dl><details className="workspace-section"><summary>Eligibility, relevance & more detail</summary><dl>{fields.slice(9).map(([label,get])=><div key={label}><dt>{label}</dt><dd>{get(item)}</dd></div>)}</dl></details><button className="button secondary" disabled={data.records.some(r=>r.opportunity.id===item.id)} onClick={()=>save(item)}>{data.records.some(r=>r.opportunity.id===item.id)?"Saved":"Save opportunity"}</button></section>)}</div></div></dialog>;
}
