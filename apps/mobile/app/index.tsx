
import { useEffect,useState } from "react";
import { ActivityIndicator,View } from "react-native";
import { router } from "expo-router";
import { readSessionToken } from "../lib/security";
import WalletHome from "./wallet";
export default function Index(){
 const [ready,setReady]=useState(false);
 useEffect(()=>{readSessionToken().then(t=>{if(t)router.replace("/wallet");else router.replace("/auth");}).finally(()=>setReady(true));},[]);
 return <View style={{flex:1,backgroundColor:"#101722",alignItems:"center",justifyContent:"center"}}>{!ready&&<ActivityIndicator color="#c6a45d"/>}</View>;
}
