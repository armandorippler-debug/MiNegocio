import {LayoutDashboard,Building2,Users,Contact,Settings,Boxes,CreditCard,Globe,Layers,History,Package,Tag,ShoppingBag,UserRound,FileText,BarChart3,Upload,type LucideIcon} from 'lucide-react'
import {accessible} from '../components/auth/ProtectedRoute'
import type {User} from '../../../shared/types'
type Entry=[string,string,LucideIcon,string]
const entries:Entry[]=[
 ['/superadmin','nav.dashboard',LayoutDashboard,'overview'],
 ['/superadmin/companies','companies.title',Building2,'manage'],
 ['/superadmin/plans','nav.plans',Boxes,'manage'],
 ['/superadmin/subscriptions','subscriptions.title',CreditCard,'manage'],
 ['/superadmin/domains','superadmin.domains',Globe,'manage'],
 ['/superadmin/modules','superadmin.modules',Layers,'manage'],
 ['/superadmin/audit','superadmin.audit',History,'manage'],
 ['/dashboard','nav.dashboard',LayoutDashboard,'overview'],
 ['/products','nav.products',Package,'business'],
 ['/categories','categories.title',Tag,'business'],
 ['/orders','nav.orders',ShoppingBag,'business'],
 ['/quotes','nav.quotes',FileText,'business'],
 ['/customers','nav.customers',UserRound,'business'],
 ['/reports','nav.reports',BarChart3,'business'],
 ['/import','nav.import',Upload,'business'],
 ['/companies','nav.company',Building2,'business'],
 ['/settings','nav.settings',Settings,'business'],
 ['/users','nav.users',Users,'team'],
 ['/roles','nav.roles',Contact,'team'],
]
export const menuFor=(user:User|null)=>entries.filter(([path])=>accessible(user,path))
