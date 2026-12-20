(()=>{
 const id=document.currentScript.dataset.load
 const group=document.querySelector('.tabbar')
 if(!group||!/^[a-f0-9]{32}$/.test(id))return
 const tool=location.pathname.slice(1).replace(/\.html$/,'')
 const tabs={kosha:['lexicon','forms','tools'],chandas:['analyse','library'],tithi:['calculator','learn']}[tool]
 if(!tabs)return
 const sent=new Set()
 function report(){
 if(document.visibilityState!=='visible')return
 const tab=tabs[Array.from(group.querySelectorAll('.tab')).findIndex(b=>b.classList.contains('active'))]
 if(!tab||sent.has(tab))return
 sent.add(tab)
 fetch('/api/analytics/tab',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,headers:{'X-Tripura-Tab':tool+'.'+tab+':'+id}}).catch(()=>{})
 }
 window.addEventListener('load',()=>{
 new MutationObserver(report).observe(group,{subtree:true,attributes:true,attributeFilter:['class']})
 document.addEventListener('visibilitychange',report)
 report()
 })
})()