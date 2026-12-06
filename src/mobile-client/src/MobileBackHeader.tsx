import React from "react";
import { View, Text, Pressable } from "react-native";
import Feather from "@expo/vector-icons/Feather";
export function MobileBackHeader({ onBack, onNotifications, backLabel = "Về trang chủ" }: { onBack: () => void; onNotifications?: () => void; backLabel?: string }) {
 return <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",paddingVertical:8}}><Pressable accessibilityRole="button" accessibilityLabel={backLabel} onPress={onBack} style={{flexDirection:"row",alignItems:"center",gap:8,minHeight:44}}><Feather name="arrow-left" size={17} color="#aaaab6"/><Text style={{color:"#aaaab6",fontSize:14}}>{backLabel}</Text></Pressable>{onNotifications && <Pressable accessibilityRole="button" accessibilityLabel="Thông báo" onPress={onNotifications} style={{padding:11,borderRadius:12,backgroundColor:"#26262d"}}><Feather name="bell" size={20} color="white"/></Pressable>}</View>;
}
