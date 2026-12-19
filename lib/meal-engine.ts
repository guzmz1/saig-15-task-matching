import type {TuntunDatabase} from './types'
import {parseHelpRequest,rankAllCandidates} from './matcher-engine.ts'
import {createEscrowOrder,acceptEscrowOrder,markOrderDelivered,confirmAndReleaseOrder} from './escrow-engine.ts'
import {submitMutualReview} from './credit-engine.ts'

export const places=['梅园1栋门口','梅园3栋门口','樱园2栋门口','桂园1栋门口','湖滨4栋门口','枫园5栋门口','图书馆正门','体育馆正门']
export const shops=['梅园二食堂','梅园一食堂','湖滨三食堂','樱园食堂','桂园食堂','枫园食堂']
export const example='中午12点30分前从梅园二食堂带一份热干面到梅园3栋门口，跑腿费8元'
export type Card={food:string;shop:string;place:string;time:string;fee:string}
export function parseMeal(text:string):Card{
 const t=text.match(/(下午|晚上|中午|早上)?\s*(\d{1,2})(?:[:：点时])(半|\d{1,2})?/)
 let h=Number(t?.[2])
 if(t&&['下午','晚上'].includes(t[1])&&h<12)h+=12
 if(t?.[1]==='中午'&&h>=1&&h<=2)h+=12
 return {food:text.match(/(?:带|买|取)(?:回来|来|上)?\s*((?:一份|一碗|两份|个)?[^，,。到送去给回\d]{1,22})/)?.[1]||'',
 shop:shops.find(x=>text.includes(x))||shops.find(x=>text.includes(x.slice(2)))||'',
 place:places.find(x=>text.includes(x.replace('门口','')))||'',
 time:t?String(h).padStart(2,'0')+':'+(t[3]==='半'?'30':(t[3]||'00').padStart(2,'0')):'',
 fee:text.match(/(\d+(?:\.\d+)?)\s*(?:元|块|积分)/)?.[1]||''}
}
type Peer={id:string;name:string;distance:number;rule:string;result:string;style:string}
type Msg={v:1;task:string;seq:number;at:string;from:string;to:string;type:string;text:string;terms:Card;order?:string}
export type Meal={id:string;card:Card;phase:'ask'|'offer'|'route'|'here'|'rate'|'done'|'cancel';peers:Peer[];round:number;winner?:string;order?:string;log:Msg[]}
export type Command={action:string;card?:Card;peer?:string;task?:string;seq?:number;radius?:number;minimum?:number;a?:number;b?:number;minutes?:number;onTime?:boolean}
const me='STU-01'
function send(m:Meal,from:string,to:string,type:string,text:string){
 const packet:Msg={v:1,task:m.id,seq:m.log.length+1,at:new Date().toISOString(),from,to,type,text,terms:m.card,order:m.order}
 m.log.push(packet);return packet
}
function invite(m:Meal){
 const batch=m.peers.filter(p=>!p.result).slice(0,3)
 if(!batch.length)throw Error('附近人选已问完，请重新发起。')
 m.round++
 for(const p of batch){
 const msg=send(m,me,p.id,'invite','能顺路帮我带'+m.card.food+'吗？'+m.card.time+'前送到'+m.card.place+'，跑腿费'+m.card.fee+'积分。')
 const ok=p.rule==='通过'
 p.result=ok?'待主人确认':'规则婉拒'
 send(m,msg.to,msg.from,ok?'pending':'decline',ok?({social:'好呀！我先问问主人能不能顺路捎上。',shy:'稍等一下，我先和主人确认时间。',tsundere:'刚好顺路，不过得先问我主人。'}[p.style]||'等我问问主人。'):'抱歉，'+p.rule+'，这次帮不上忙了。')
 }
}
export function step(db:TuntunDatabase,c:Command){
 let m=db.meal
 if(c.action==='start'){
 if(m&&!['done','cancel'].includes(m.phase))throw Error('请先完成或结束上一单')
 if((m?.id||'')!==(c.task||'')||m?.log.length!==c.seq)throw Error('任务已变化，请刷新')
 const radius=c.radius??650, minimum=c.minimum??1
 if(![100,300,650].includes(radius)||![1,5,10].includes(minimum))throw Error('请核对预设规则')
 const k=c.card!
 if(!k||typeof k.food!=='string'||typeof k.time!=='string'||typeof k.fee!=='string'||!shops.includes(k.shop)||!places.includes(k.place)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(k.time)||!/^\d{1,2}(\.\d{1,2})?$/.test(k.fee)||+k.fee<1||+k.fee>Math.min(50,db.limits.maxSingleOrderCents/100)||!k.food?.trim()||k.food.length>24||/\d{4}|电话|宿舍|定位|微信|房号/.test(k.food))throw Error('请核对餐品、公共交接点、时间和积分（1 至 50，且不超过当前限额）。餐品中请勿填写个人信息。')
 const card={food:k.food.trim(),shop:k.shop,place:k.place,time:k.time,fee:k.fee}
 const parsed=parseHelpRequest(k.shop)
 const h=Number(k.time.slice(0,2))
 parsed.timeSlot=h<11?'09:30-11:30':h<14?'11:30-13:30':h<17?'14:00-17:00':h<19?'17:30-19:30':'19:00-21:30'
 const peers=rankAllCandidates(db,me,parsed).filter(p=>!db.privacy.blockedPeerIds.includes(p.studentId)).map(p=>{
 const s=db.students.find(x=>x.id===p.studentId)!
 const fits=s.freeSlots.some(t=>t.split('-')[0]<=k.time&&t.split('-')[1]>=k.time)
 return {id:s.id,name:s.tuntunName,style:s.personality,distance:p.distanceMeters,rule:!fits?'交接时段没空':!s.willingTags.includes('带饭')?'主人未开启带饭':p.creditScore<65?'信用审核中':p.distanceMeters>radius?'取餐点太远':+k.fee<minimum?'低于主人要求的 '+minimum+' 积分':'通过',result:''}
 })
 m=db.meal={id:'MEAL-'+Date.now(),card,peers,round:0,phase:'ask',log:[]}
 send(m,'owner',me,'authorize','同意询问附近同学，仅分享任务卡，暂不扣款。')
 invite(m);return m
 }
 if(!m||c.task!==m.id||c.seq!==m.log.length)throw Error('进度已更新，请重新加载')
 const p=m.peers.find(p=>p.id===c.peer)
 const w=m.winner||''
 if(c.action==='cancel'&&['ask','offer'].includes(m.phase)){
 m.phase='cancel';for(const x of m.peers.filter(p=>['待主人确认','已提议'].includes(p.result))){x.result='已撤回';send(m,me,x.id,'withdraw','计划有变，这次先不用带了。')}
 send(m,me,'owner','cancel','已结束询问，未冻结积分。')
 }else if(c.action==='next'&&m.phase==='ask'&&!m.peers.some(x=>x.result==='待主人确认')){
 m.peers=m.peers.filter(x=>x.result||!db.privacy.blockedPeerIds.includes(x.id))
 invite(m)
 }
 else if(m.phase==='ask'&&p?.result==='待主人确认'&&['accept','reject'].includes(c.action)){
 const yes=c.action==='accept'
 if(yes&&db.privacy.blockedPeerIds.includes(p.id))throw Error('该同学已被屏蔽，请婉拒或撤回求助')
 p.result=yes?'已提议':'主人婉拒'
 send(m,p.id,me,yes?'offer':'decline',yes?'主人同意按卡片时间和地点当面交接，跑腿费 '+m.card.fee+' 积分。你确认吗？':'主人临时有事，这次不接啦。')
 if(yes){m.winner=p.id;m.phase='offer'}
 }else if(c.action==='confirm'&&m.phase==='offer'){
 if(db.privacy.blockedPeerIds.includes(w))throw Error('该联系人已拉黑，请撤回求助')
 const k=m.card
 const o=createEscrowOrder(db,{requesterId:me,category:'带饭',title:k.food+' · '+k.time+' 前送达',pickupLocation:k.shop,dropoffLocation:k.place,amountCents:Math.round(+k.fee*100)})
 acceptEscrowOrder(db,o.id,w);m.order=o.id;m.phase='route'
 for(const x of m.peers.filter(x=>x.result==='待主人确认')){x.result='已撤回';send(m,me,x.id,'withdraw','已经有人接单啦，谢谢！')}
 send(m,me,w,'confirm','主人同意见面，积分已冻结。请按约定送达。')
 }else if(c.action==='deliver'&&m.phase==='route'){
 markOrderDelivered(db,m.order!);m.phase='here';send(m,w,me,'delivered','到'+m.card.place+'了，请核对餐品后确认收货。')
 }else if(c.action==='pay'&&m.phase==='here'){
 confirmAndReleaseOrder(db,m.order!);m.phase='rate';send(m,me,w,'release','收到啦，主人确认放款，谢谢你！')
 }else if(c.action==='rate'&&m.phase==='rate'){
 if(![c.a,c.b].every(x=>Number.isInteger(x)&&x!>=1&&x!<=5)||!Number.isInteger(c.minutes)||c.minutes!<1||c.minutes!>1440||typeof c.onTime!=='boolean')throw Error('请双方评分并填写实际模拟用时')
 submitMutualReview(db,{linkedEscrowOrderId:m.order,requesterId:me,helperId:w,category:'带饭',amountCents:Math.round(+m.card.fee*100),requesterRating:c.a!,helperRating:c.b!,onTime:c.onTime,durationMinutes:c.minutes!,comment:'带饭互评 '+m.id})
 m.phase='done';send(m,me,w,'review',c.a+' 星');send(m,w,me,'review',c.b+' 星')
 }else throw Error('当前进度不允许此操作')
 return m
}
