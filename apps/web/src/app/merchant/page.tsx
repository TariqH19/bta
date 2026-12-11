"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, getToken } from "@/lib/api";
type Profile={id:string;name:string};
type Checkout={id:string;reference:string;amountMinor:string;currency:string;description:string;status:string;checkoutUrl:string;createdAt:string};
const toMinor=(value:string)=>{if(!/^\d{1,10}(\.\d{1,2})?$/.test(value))throw new Error("Enter an amount with up to two decimal places");const [whole,part=""]=value.split(".");return (BigInt(whole)*100n+BigInt((part+"00").slice(0,2))).toString()};
export default function MerchantPage(){
  const [profile,setProfile]=useState<Profile|null>(null);const [items,setItems]=useState<Checkout[]>([]);const [name,setName]=useState("");const [amount,setAmount]=useState("10.00");const [currency,setCurrency]=useState("EUR");const [description,setDescription]=useState("Sandbox purchase");const [notice,setNotice]=useState("");const [busy,setBusy]=useState(false);const [authenticated,setAuthenticated]=useState(false);
  const load=useCallback(async()=>{if(!getToken()){setAuthenticated(false);setNotice("Sign in to manage merchant checkout.");return}try{const p=await api<{profile:Profile|null}>("/v1/merchant/profile");setProfile(p.profile);setAuthenticated(true);if(p.profile){const d=await api<{items:Checkout[]}>("/v1/merchant/checkout-sessions");setItems(d.items)}}catch(e:any){setAuthenticated(false);setNotice(e.message)}},[]);
  useEffect(()=>{void load()},[load]);
  const saveProfile=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);try{await api("/v1/merchant/profile","POST",{name});await load()}catch(e:any){setNotice(e.message)}finally{setBusy(false)}};
  const create=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);try{const d=await api<{checkoutUrl:string;note:string}>("/v1/merchant/checkout-sessions","POST",{amountMinor:toMinor(amount),currency,description});setNotice(d.note);await load()}catch(e:any){setNotice(e.message)}finally{setBusy(false)}};
  return <main className="shell"><header className="top"><Link className="brand" href="/"><span className="mark">BTA</span><span>Merchant checkout</span></Link><Link className="action" href="/methods">Payment methods</Link></header>
    {!authenticated?<section className="panel auth-wrap"><h1>Sign in required</h1><p className="muted">{notice} <Link href="/">Sign in</Link></p></section>:!profile?<section className="panel auth-wrap"><h1>Merchant profile</h1><p className="muted">Create a sandbox merchant to generate checkout links.</p><form className="form" onSubmit={saveProfile}><label>Merchant name<input required maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label><button className="action primary" disabled={busy}>Create profile</button></form></section>:<>
      <section className="panel"><h1>{profile.name}</h1><p className="muted">Create a test checkout link for a customer.</p><form className="form" onSubmit={create}><label>Amount<input required inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)}/></label><label>Currency<select value={currency} onChange={e=>setCurrency(e.target.value)}><option>EUR</option><option>USD</option><option>GBP</option></select></label><label>Description<input required maxLength={180} value={description} onChange={e=>setDescription(e.target.value)}/></label><button className="action primary" disabled={busy}>Create checkout link</button></form>{notice&&<p className="notice" role="status">{notice}</p>}</section>
      <section className="panel"><h2>Checkout sessions</h2>{items.map(x=><div className="activity row" key={x.id}><div><b>{x.description}</b><div className="muted">{x.reference} · {x.currency} {(Number(x.amountMinor)/100).toFixed(2)} · {x.status}</div></div><a className="action" href={x.checkoutUrl} target="_blank" rel="noreferrer">Open checkout</a></div>)}{items.length===0&&<p className="muted">No sessions yet.</p>}</section>
    </>}
    <p className="notice">Sandbox only. Checkout status is simulated; no payment processor, card network or crypto transfer is used.</p>
  </main>;
}
