"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, getToken, setToken } from "@/lib/api";
type Checkout={id:string;reference:string;merchantName:string;amountMinor:string;currency:string;description:string;status:string;methodType?:string|null};
type Method={id:string;type:string;label:string;assetCode?:string|null};
export default function CheckoutPage(){
  const {token}=useParams<{token:string}>();const [checkout,setCheckout]=useState<Checkout|null>(null);const [methods,setMethods]=useState<Method[]>([]);const [selected,setSelected]=useState("");const [identifier,setIdentifier]=useState("");const [password,setPassword]=useState("");const [signedIn,setSignedIn]=useState(false);const [notice,setNotice]=useState("Loading checkout…");const [busy,setBusy]=useState(false);
  const load=useCallback(async()=>{try{const d=await api<{checkout:Checkout}>(`/v1/public/checkout/${encodeURIComponent(token)}`);setCheckout(d.checkout);setNotice("")}catch(e:any){setNotice(e.message)}},[token]);
  const loadMethods=useCallback(async()=>{try{const d=await api<{items:Method[]}>("/v1/payment-methods");setMethods(d.items);setSelected(d.items[0]?.id??"");setSignedIn(true)}catch{setSignedIn(false)}},[]);
  useEffect(()=>{void load();if(getToken())void loadMethods()},[load,loadMethods]);
  const login=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);try{const d=await api<{token:string}>("/v1/auth/login","POST",{identifier,password});setToken(d.token);await loadMethods();setNotice("")}catch(e:any){setNotice(e.message)}finally{setBusy(false)}};
  const pay=async()=>{if(!selected)return;setBusy(true);try{const d=await api<{note:string}>(`/v1/checkout/${encodeURIComponent(token)}/pay`,"POST",{paymentMethodId:selected});setNotice(d.note);await load()}catch(e:any){setNotice(e.message)}finally{setBusy(false)}};
  const cancel=async()=>{setBusy(true);try{await api(`/v1/checkout/${encodeURIComponent(token)}/cancel`,"POST",{});await load()}catch(e:any){setNotice(e.message)}finally{setBusy(false)}};
  return <main className="shell"><header className="top"><Link className="brand" href="/"><span className="mark">BTA</span><span>Sandbox checkout</span></Link><span className="pill">TEST ONLY</span></header>
    <section className="panel auth-wrap"><div className="eyebrow">BTA CHECKOUT</div><h1>{checkout?.merchantName??"Checkout"}</h1>{checkout&&<><p className="muted">{checkout.description}</p><div className="checkout-total">{checkout.currency} {(Number(checkout.amountMinor)/100).toFixed(2)}</div><p className="muted">Reference {checkout.reference}</p>
      {checkout.status==="PENDING"&&!signedIn&&<><p>Sign in to choose a saved sandbox payment method.</p><form className="form" onSubmit={login}><label>Email or username<input required value={identifier} onChange={e=>setIdentifier(e.target.value)}/></label><label>Password<input required type="password" value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="action primary" disabled={busy}>Sign in</button></form><p className="muted">Need an account? <Link href="/">Create one first</Link></p></>}
      {checkout.status==="PENDING"&&signedIn&&<><label className="form">Payment method<select value={selected} onChange={e=>setSelected(e.target.value)}>{methods.map(m=><option key={m.id} value={m.id}>{m.label}{m.assetCode?` · ${m.assetCode}`:""}</option>)}</select></label>{methods.length===0&&<p className="muted">Add a method on the <Link href="/methods">payment methods page</Link> first.</p>}<div className="actions"><button className="action primary" disabled={busy||!selected} onClick={pay}>Complete sandbox payment</button><button className="action" disabled={busy} onClick={cancel}>Cancel</button></div></>}
      {checkout.status!=="PENDING"&&<div className="pill">{checkout.status.replaceAll("_"," ")}{checkout.methodType?` · ${checkout.methodType}`:""}</div>}
    </>}{notice&&<p className="notice" role="status">{notice}</p>}<p className="notice">No funds, card details, bank credentials or crypto assets are moved or stored.</p></section>
  </main>;
}
