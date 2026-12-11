"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, getToken } from "@/lib/api";
type Method = { id:string; type:"BTA"|"CARD"|"BANK"|"CRYPTO"; label:string; assetCode?:string|null; network?:string|null };
export default function PaymentMethods() {
  const [items,setItems]=useState<Method[]>([]); const [notice,setNotice]=useState(""); const [asset,setAsset]=useState("ETH"); const [authenticated,setAuthenticated]=useState(false);
  const load=useCallback(async()=>{if(!getToken()){setAuthenticated(false);setNotice("Sign in to manage payment methods.");return}try{const data=await api<{items:Method[]}>("/v1/payment-methods");setItems(data.items);setAuthenticated(true)}catch(e:any){setAuthenticated(false);setNotice(e.message)}},[]);
  useEffect(()=>{void load()},[load]);
  const add=async(type:string)=>{try{const data=await api<{note:string}>("/v1/payment-methods","POST",{type,assetCode:asset});setNotice(data.note);await load()}catch(e:any){setNotice(e.message)}};
  const remove=async(id:string)=>{try{await api(`/v1/payment-methods/${id}`,"DELETE");await load()}catch(e:any){setNotice(e.message)}};
  return <main className="shell"><header className="top"><Link className="brand" href="/"><span className="mark">BTA</span><span>Payment methods</span></Link><Link className="action" href="/merchant">Merchant</Link></header>
    <section className="panel"><h1>Payment methods</h1><p className="muted">These are sandbox profiles. Never enter a real card number, bank login or private key.</p>
      {authenticated?<><div className="actions method-actions"><button className="action" onClick={()=>add("CARD")}>Add demo card</button><button className="action" onClick={()=>add("BANK")}>Add demo bank</button><label className="crypto-picker">Crypto asset<select value={asset} onChange={e=>setAsset(e.target.value)}><option>ETH</option><option>BTC</option><option>USDC</option><option>USDT</option></select></label><button className="action" onClick={()=>add("CRYPTO")}>Add sandbox crypto</button></div>
      {items.map(m=><div className="activity row" key={m.id}><div><b>{m.label}</b><div className="muted">{m.type}{m.assetCode?` · ${m.assetCode}`:""}{m.network?` · ${m.network}`:""}</div></div>{m.type!=="BTA"&&<button className="action" onClick={()=>remove(m.id)}>Remove</button>}</div>)}</>:<p className="notice">{notice} <Link href="/">Sign in</Link></p>}
      {notice&&<p className="notice" role="status">{notice}</p>}
    </section><p className="notice">Payments only change sandbox records. No card or bank data is stored, and no cryptocurrency is transferred.</p>
  </main>;
}
