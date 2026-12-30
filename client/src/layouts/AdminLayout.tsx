import {useState,useEffect,useRef,type CSSProperties,type ReactNode} from 'react'
import {Link,NavLink,useLocation} from 'react-router-dom'
import {LogOut,PanelLeft,Menu,X,ChevronRight,Store,ArrowUpRight,ArrowLeft} from 'lucide-react'
import {Brand,Preferences} from '../components/ui/System'
import {useAuth} from '../contexts/AuthContext'
import {useI18n} from '../contexts/I18nContext'
import {useApp} from '../contexts/AppContext'
import {api} from '../services/api'
import {menuFor} from './navigation'
import {useStoreTabMeta} from '../utils/storeTabMeta'
import type {Company} from '../../../shared/types'

export default function AdminLayout({children}:{children:ReactNode}){
 const {user,logout}=useAuth()
 const {theme}=useApp()
 const {t,language}=useI18n()
 const {pathname}=useLocation()
 const [compact,setCompact]=useState(()=>localStorage.getItem('mn-compact')==='true')
 const [open,setOpen]=useState(false)
 const [actionsOpen,setActionsOpen]=useState(false)
 const [accountOpen,setAccountOpen]=useState(false)
 const actionsRef=useRef<HTMLDivElement>(null)
 const actionsButton=useRef<HTMLButtonElement>(null)
 const [company,setCompany]=useState<{
  id:string
  name:string
  slug:string
  modules?:string[]
  settings:Pick<Company['settings'],'panelLogo'|'panelPrimaryColor'|'panelHoverColor'|'panelTextColor'>
 }|null>(null)
 const storeSlug=company?.slug??null
 useStoreTabMeta(
  `${company?.name ?? t('app.name')} · ${t('ui.controlPanel')}`,
  company?.settings.panelLogo ?? null,
 )
 const drawer=useRef<HTMLDialogElement>(null)
 const entries=menuFor(user)
 const current=entries.find(([path])=>path===pathname)
 useEffect(()=>{setOpen(false);setActionsOpen(false);setAccountOpen(false)},[pathname])
 useEffect(()=>{
  if(!actionsOpen)return
  const outside=(e:PointerEvent)=>{if(!actionsRef.current?.contains(e.target as Node))setActionsOpen(false)}
  const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){setActionsOpen(false);actionsButton.current?.focus()}}
  document.addEventListener('pointerdown',outside)
  document.addEventListener('keydown',escape)
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape)}
 },[actionsOpen])
 useEffect(()=>{if(open)drawer.current?.showModal();else drawer.current?.close()},[open])
 useEffect(()=>{
  if(!user?.companyId){setCompany(null);return}
  api.companies.branding(user.companyId).then(setCompany).catch(()=>setCompany(null))
  const onCompanyUpdated=(e:Event)=>{
   const detail=(e as CustomEvent<Company>).detail
   if(detail?.id===user.companyId)setCompany(detail)
  }
  window.addEventListener('mn-company-updated',onCompanyUpdated)
  return()=>window.removeEventListener('mn-company-updated',onCompanyUpdated)
 },[user?.companyId])
 function sidebar(small:boolean){
 const visibleEntries=small?entries.filter(([path])=>path!=='/reports'):entries
 const brandNode=company?(
  <div className="ds-brand">
   {company.settings.panelLogo?(
    <span className="sf-brand-square">
     <img src={company.settings.panelLogo} alt={company.name}/>
    </span>
   ):(
    <span>{company.name.slice(0,1).toUpperCase()}</span>
   )}
   <strong>{company.name}</strong>
  </div>
 ):<Brand/>
 return <><div className="ds-aside-head">{brandNode}{small&&<button className="ds-icon" aria-label={t('common.close')} onClick={()=>setOpen(false)}><X/></button>}</div>
 <nav aria-label={t('ui.navigation')}>
 {visibleEntries.map(([path,key,Icon,group],i)=><div key={path}>
 {visibleEntries[i-1]?.[3]!==group&&<h3>{t('ui.'+group)}</h3>}
 <NavLink end title={t(key)} aria-label={t(key)} to={path} onClick={()=>setOpen(false)}><Icon size={19}/><span>{t(key)}</span></NavLink></div>)}
 {!visibleEntries.length&&<p>{t('ui.empty')}</p>}
 </nav>
 <button className="btn-logout" title={t('auth.logout')} aria-label={t('auth.logout')} onClick={logout}><LogOut size={19}/><span>{t('auth.logout')}</span></button></>
 }
 const panelStyle=company?({
  ...(company.settings.panelPrimaryColor?{
   '--color-primary':company.settings.panelPrimaryColor,
   '--color-primary-soft':`color-mix(in srgb, ${company.settings.panelPrimaryColor} 12%, transparent)`,
   '--color-focus':`color-mix(in srgb, ${company.settings.panelPrimaryColor} 28%, transparent)`,
  }:{}),
  ...(company.settings.panelHoverColor?{'--color-primary-hover':company.settings.panelHoverColor}:{}),
  ...(company.settings.panelTextColor&&theme==='light'?{'--color-text':company.settings.panelTextColor}:{}),
 } as CSSProperties):undefined
 return <div data-theme={theme} style={panelStyle} className={'ds ds-shell'+(compact?' compact':'')}>
 <aside className="ds-sidebar">{sidebar(false)}</aside>
 <dialog ref={drawer} className="ds-sidebar drawer" aria-label={t('ui.navigation')} onClose={()=>setOpen(false)} onClick={e=>{if(e.target===drawer.current&&e.clientX>drawer.current.offsetWidth)setOpen(false)}}>{open&&sidebar(true)}</dialog>
 <div className="ds-workspace">
 <header className="ds-top mn-admin-top">
 <style>{`
 .mn-admin-actions{display:contents}
 .mn-admin-actions-toggle{display:none}
 .mn-admin-actions-panel{display:contents}
 .mn-account-email,.mn-account-heading,.mn-account-chevron{display:none}
 .mn-account-trigger{cursor:pointer}
 .mn-account-page{max-width:600px;margin:0 auto}
 .mn-account-page .ds-page-head{justify-content:flex-start;gap:.5rem}
 .mn-account-page .ds-page-head h1{margin:0}
 .mn-account-page .ds-form{overflow-wrap:anywhere}
 @media(max-width:640px){
  dialog.ds-sidebar.drawer[open]{display:flex;flex-direction:column;box-sizing:border-box;height:100dvh;max-height:100dvh;overflow:hidden;padding-bottom:max(12px,env(safe-area-inset-bottom));}
  dialog.ds-sidebar.drawer[open] .ds-aside-head{flex-shrink:0;}
  dialog.ds-sidebar.drawer[open] nav{flex:1 1 0;min-height:0;overflow-y:auto;overscroll-behavior:contain;}
  dialog.ds-sidebar.drawer[open] .btn-logout{position:static;flex:0 0 auto;margin-top:8px;}

  .mn-admin-top{gap:.5rem;padding-inline:.75rem;min-width:0}
  .mn-admin-top .ds-menu,.mn-admin-actions-toggle{flex-shrink:0}
  .mn-admin-top .ds-panel-store-btn{min-width:0;padding:.5rem .65rem;gap:.25rem}
  .mn-admin-top .ds-panel-store-btn span{overflow:hidden;text-overflow:ellipsis}
  .mn-admin-top .ds-panel-store-btn svg{flex-shrink:0}
  .mn-admin-actions{display:block;position:relative;flex-shrink:0}
  .mn-admin-actions-toggle{display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:var(--color-primary-soft);color:var(--color-text);font-weight:750;font-size:.8rem;border:1px solid var(--color-border);padding:0}
  .mn-admin-actions-panel{display:none;position:absolute;right:0;top:calc(100% + .5rem);z-index:50;width:min(280px,calc(100vw - 1.5rem));box-sizing:border-box;padding:.75rem;background:var(--color-surface);border:1px solid var(--color-border);border-radius:var(--radius-lg);box-shadow:0 8px 24px #0002}
  .mn-admin-actions-panel.is-open{display:flex;flex-direction:column;gap:.75rem}
  .mn-admin-top .mn-admin-actions-panel .ds-prefs{margin-left:0;justify-content:space-between}
  .mn-admin-actions-panel .ds-profile{border-left:0;padding-left:0;min-width:0}
  .mn-admin-actions-panel .ds-profile{order:-1;display:flex;align-items:center;gap:.65rem;padding-bottom:.75rem;border-bottom:1px solid var(--color-border)}
  .mn-admin-actions-panel .ds-profile div{display:flex;flex-direction:column;gap:.15rem;min-width:0;overflow-wrap:anywhere}
  .mn-admin-actions-panel .ds-profile strong{font-size:.9rem}
  .mn-admin-actions-panel .ds-profile small{font-size:.72rem;color:var(--color-text-secondary)}
  .mn-account-email,.mn-account-heading,.mn-account-chevron{display:block}
  .mn-account-chevron{margin-left:auto;flex-shrink:0}
  .mn-account-heading{font-size:.72rem;color:var(--color-text-secondary);font-weight:600}
 }
 `}</style>
 <button aria-label={t(compact?'ui.expand':'ui.collapse')} className="ds-icon ds-collapse" onClick={()=>{localStorage.setItem('mn-compact',String(!compact));setCompact(!compact)}}><PanelLeft size={21}/></button>
 <button aria-label={t('landing.menu')} className="ds-icon ds-menu" onClick={()=>setOpen(true)}><Menu/></button>
 <div style={{flex:1}}/>
 {storeSlug&&<Link className="ds-btn quiet ds-panel-store-btn" to={`/loja/${storeSlug}`}><Store size={16}/><span>{t('settings.myStore')}</span><ArrowUpRight size={14}/></Link>}
 <div className="mn-admin-actions" ref={actionsRef}>
 <button ref={actionsButton} type="button" className="ds-icon mn-admin-actions-toggle" aria-label={language==='es'?'Mi cuenta':'Minha conta'} aria-expanded={actionsOpen} aria-controls="mn-admin-actions-panel" onClick={()=>setActionsOpen(v=>!v)}>{user?.name?.trim().split(/\s+/).slice(0,2).map(n=>n[0]?.toUpperCase()).join('') || 'U'}</button>
 <div id="mn-admin-actions-panel" className={'mn-admin-actions-panel'+(actionsOpen?' is-open':'')}>
 <Preferences/><div className="ds-profile mn-account-trigger" role="button" tabIndex={0} onClick={()=>{setAccountOpen(true);setActionsOpen(false)}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setAccountOpen(true);setActionsOpen(false)}}}><span>{user?.name.slice(0,1)}</span><div><small className="mn-account-heading">{language==='es'?'Mi cuenta':'Minha conta'}</small><strong>{user?.name}</strong><small className="mn-account-email">{user?.email}</small><small>{t('roles.'+user?.role)}</small></div><ChevronRight className="mn-account-chevron" size={18}/></div>
 </div></div>
 </header>
 <main key={pathname}><div className="ds-crumb">{t(user?.role==='super_admin'?'ui.platform':'ui.business')}{accountOpen?<><ChevronRight size={14}/>{language==='es'?'Mi cuenta':'Minha conta'}</>:current&&<><ChevronRight size={14}/>{t(current[1])}</>}</div>{accountOpen ? <section className="mn-account-page">
 <div className="ds-page-head"><button type="button" className="ds-icon" aria-label={language==='es'?'Volver':'Voltar'} onClick={()=>setAccountOpen(false)}><ArrowLeft size={20}/></button><h1>{language==='es'?'Mi cuenta':'Minha conta'}</h1></div>
 <div className="card ds-form"><div className="ds-profile"><span>{user?.name.slice(0,1)}</span><div><strong>{user?.name}</strong><small>{t('roles.'+user?.role)}</small></div></div>
 <div><small>{language==='es'?'Nombre':'Nome'}</small><div>{user?.name}</div></div>
 <div><small>Email</small><div>{user?.email}</div></div>
 <div><small>{language==='es'?'Teléfono':'Telefone'}</small><div>{user?.phone || '—'}</div></div>
 </div></section> : children}</main>
 </div></div>
}
