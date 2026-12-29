import type {ReactNode} from 'react'
import {Brand,Preferences} from '../components/ui/System'
import {useI18n} from '../contexts/I18nContext'
import {useApp} from '../contexts/AppContext'
import ShopIllustration from '../pages/ShopIllustration'
export default function AuthLayout({children}:{children:ReactNode}){
 const {theme}=useApp()
 const {t}=useI18n()
 return <main className="ds ds-auth" data-theme={theme}>
 <header><Brand/><Preferences/></header>
 <div className="ds-auth-body"><aside><ShopIllustration/><h2>{t('landing.line1')} <em>{t('landing.line2')}</em></h2></aside>
 <section>{children}</section></div></main>
}
