import {useState,type ReactNode,type ComponentProps} from 'react'
import {Link} from 'react-router-dom'
import {Globe2,Store,Sun,Moon,Search,Package,X,type LucideIcon} from 'lucide-react'
import {useI18n} from '../../contexts/I18nContext'
import {useApp} from '../../contexts/AppContext'

export function Brand(){
 const {t}=useI18n()
 return <Link className="ds-brand" to="/" title={t('ui.back')} aria-label={t('app.name')}><span><Store size={23}/></span><strong>{t('app.name')}</strong></Link>
}
export function Preferences({showTheme=true}:{showTheme?:boolean}={}){
 const {theme,setTheme}=useApp()
 const {language,setLanguage,t}=useI18n()
 const next=theme==='light'?'dark':'light'
 return <div className="ds-prefs"><label><Globe2 size={17}/><select aria-label={t('common.language')} value={language} onChange={e=>setLanguage(e.target.value==='es'?'es':'pt-BR')}><option value="pt-BR">{t('landing.pt')}</option><option value="es">{t('landing.es')}</option></select></label>
 {showTheme&&<button className="ds-icon ds-theme" title={t('common.'+next)} aria-label={t('common.'+next)} onClick={()=>setTheme(next)}>{next==='dark'?<Moon size={19}/>:<Sun size={19}/>}</button>}</div>
}
export function Button({className='',...props}:ComponentProps<'button'>){
 return <button type="button" className={'ds-btn '+className} {...props}/>
}
export function Field({label,action,...props}:ComponentProps<'input'>&{label:string;action?:ReactNode}){
 return <div className="ds-field"><label htmlFor={props.id}>{label}</label><div><input {...props}/>{action}</div></div>
}
export function Metric({icon:Icon,title,value}:{icon:LucideIcon;title:string;value:ReactNode}){
 return <article className="card ds-metric"><span><Icon size={21}/></span><h3>{title}</h3><strong>{value}</strong></article>
}
export function Badge({status}:{status:string}){
 const {t}=useI18n()
 return <span className={'ds-badge '+status}>{t('ui.'+status)}</span>
}
export function Thumb({src,alt}:{src?:string;alt:string}){
 const [broken,setBroken]=useState(false)
 if(!src||broken)return <Package size={18}/>
 return <img src={src} alt={alt} onError={()=>setBroken(true)} style={{width:34,height:34,objectFit:'cover',borderRadius:8,flexShrink:0,border:'1px solid var(--color-border)'}}/>
}
export function DataTable<T extends {id:string}>({rows,columns,details,onView,onDeleteSelected}:{rows:T[];columns:[string,(item:T)=>ReactNode][];details?:(item:T,close:()=>void)=>ReactNode;onView?:(item:T)=>void;onDeleteSelected?:(ids:string[])=>Promise<void>|void}){
 const {t}=useI18n()
 const [query,setQuery]=useState('')
 const [selected,select]=useState<T|null>(null)
 const [checkedIds,setCheckedIds]=useState<Set<string>>(()=>new Set())
 const [confirmBulk,setConfirmBulk]=useState(false)
 const [bulkBusy,setBulkBusy]=useState(false)
 const filtered=rows.filter(row=>Object.values(row).some(v=>typeof v==='string'&&v.toLowerCase().includes(query.toLowerCase().trim())))
 const visibleIds=filtered.map(r=>r.id)
 const allVisibleChecked=visibleIds.length>0&&visibleIds.every(id=>checkedIds.has(id))
 function toggleAll(){
  setConfirmBulk(false)
  setCheckedIds(prev=>{
   const next=new Set(prev)
   if(allVisibleChecked)visibleIds.forEach(id=>next.delete(id))
   else visibleIds.forEach(id=>next.add(id))
   return next
  })
 }
 function toggleOne(id:string){
  setConfirmBulk(false)
  setCheckedIds(prev=>{
   const next=new Set(prev)
   if(next.has(id))next.delete(id)
   else next.add(id)
   return next
  })
 }
 async function runBulkDelete(){
  if(!onDeleteSelected||!checkedIds.size||bulkBusy)return
  setBulkBusy(true)
  try{
   await onDeleteSelected(Array.from(checkedIds))
   setCheckedIds(new Set())
   setConfirmBulk(false)
  }finally{
   setBulkBusy(false)
  }
 }
 return <section className="ds-table">
 <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:'0.75rem',flexWrap:'wrap',marginBottom:'0.65rem'}}>
  <label className="ds-search" style={{margin:0,flex:'1 1 240px'}}><Search size={18}/><input type="search" value={query} placeholder={t('common.search')} aria-label={t('common.search')} onChange={e=>setQuery(e.target.value)}/></label>
  {onDeleteSelected&&checkedIds.size>0&&(
   <div style={{display:'flex',alignItems:'center',gap:'0.45rem',flexWrap:'wrap'}}>
    <small style={{fontWeight:650,color:'var(--color-text-secondary)'}}>{checkedIds.size} {t('common.selected')}</small>
    <Button className="quiet" style={{padding:'0.32rem 0.65rem',fontSize:'var(--text-xs)',minHeight:'32px'}} disabled={bulkBusy} onClick={()=>{setCheckedIds(new Set());setConfirmBulk(false)}}>{t('common.clear')}</Button>
    {confirmBulk?(
     <>
      <Button className="danger" style={{padding:'0.32rem 0.7rem',fontSize:'var(--text-xs)',minHeight:'32px'}} disabled={bulkBusy} onClick={()=>void runBulkDelete()}>{t(bulkBusy?'common.loading':'common.confirmDelete')}</Button>
      <Button className="secondary" style={{padding:'0.32rem 0.65rem',fontSize:'var(--text-xs)',minHeight:'32px'}} disabled={bulkBusy} onClick={()=>setConfirmBulk(false)}>{t('common.cancel')}</Button>
     </>
    ):(
     <Button className="danger" style={{padding:'0.32rem 0.7rem',fontSize:'var(--text-xs)',minHeight:'32px'}} disabled={bulkBusy} onClick={()=>setConfirmBulk(true)}>{t('common.deleteSelected')}</Button>
    )}
   </div>
  )}
 </div>
 <div className="ds-scroll"><table><thead><tr>{onDeleteSelected&&<th style={{width:'38px'}}><input type="checkbox" aria-label={t('common.selectAll')} checked={allVisibleChecked} onChange={toggleAll}/></th>}{columns.map(([key])=><th key={key}>{t(key)}</th>)}<th>{t('common.actions')}</th></tr></thead>
 <tbody>{filtered.map(row=><tr key={row.id}>{onDeleteSelected&&<td><input type="checkbox" aria-label={row.id} checked={checkedIds.has(row.id)} onChange={()=>toggleOne(row.id)}/></td>}{columns.map(([key,render])=><td key={key}>{render(row)}</td>)}<td><Button className="quiet" onClick={()=>onView?onView(row):select(row)}>{t('common.view')}</Button></td></tr>)}</tbody></table></div>
 {!filtered.length&&<p className="ds-empty">{t('ui.empty')}</p>}
 {selected&&details&&<dialog aria-label={t('ui.details')} ref={node=>{if(node&&!node.open)node.showModal()}} onClose={()=>select(null)}>
 <div className="ds-dialog-head"><h2>{t('ui.details')}</h2><button type="button" className="ds-icon" aria-label={t('common.close')} onClick={()=>select(null)}><X size={18}/></button></div>
 {details(selected,()=>select(null))}</dialog>}</section>
}
