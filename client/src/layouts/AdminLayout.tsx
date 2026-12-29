import {useState,useEffect,useRef,type CSSProperties,type ReactNode} from 'react'
import {Link,NavLink,useLocation} from 'react-router-dom'
import {LogOut,PanelLeft,Menu,X,ChevronRight,Store,ArrowUpRight} from 'lucide-react'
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
 const {t}=useI18n()
 const {pathname}=useLocation()
 const [compact,setCompact]=useState(()=>localStorage.getItem('mn-compact')==='true')
 const [open,setOpen]=useState(false)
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
 useEffect(()=>{setOpen(false)},[pathname])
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
 {entries.map(([path,key,Icon,group],i)=><div key={path}>
 {entries[i-1]?.[3]!==group&&<h3>{t('ui.'+group)}</h3>}
 <NavLink end title={t(key)} aria-label={t(key)} to={path} onClick={()=>setOpen(false)}><Icon size={19}/><span>{t(key)}</span></NavLink></div>)}
 {!entries.length&&<p>{t('ui.empty')}</p>}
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
 <header className="ds-top">
 <button aria-label={t(compact?'ui.expand':'ui.collapse')} className="ds-icon ds-collapse" onClick={()=>{localStorage.setItem('mn-compact',String(!compact));setCompact(!compact)}}><PanelLeft size={21}/></button>
 <button aria-label={t('landing.menu')} className="ds-icon ds-menu" onClick={()=>setOpen(true)}><Menu/></button>
 <div style={{flex:1}}/>
 {storeSlug&&<Link className="ds-btn quiet ds-panel-store-btn" to={`/loja/${storeSlug}`}><Store size={16}/><span>{t('settings.myStore')}</span><ArrowUpRight size={14}/></Link>}
 <Preferences/><div className="ds-profile"><span>{user?.name.slice(0,1)}</span><div><strong>{user?.name}</strong><small>{t('roles.'+user?.role)}</small></div></div>
 </header>
 <main key={pathname}><div className="ds-crumb">{t(user?.role==='super_admin'?'ui.platform':'ui.business')}{current&&<><ChevronRight size={14}/>{t(current[1])}</>}</div>{children}</main>
 </div></div>
}
