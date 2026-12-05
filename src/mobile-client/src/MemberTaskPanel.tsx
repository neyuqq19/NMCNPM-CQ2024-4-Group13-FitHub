import React, { useCallback, useRef } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import { MobileBackHeader } from "./MobileBackHeader";
import { IncidentPanel } from "./IncidentPanel";
import { TrainingPlanPanel } from "./TrainingPlanPanel";
import { C } from "./theme";
import type { TrainingPlanDayDto } from "@fithub/contracts";

export function MemberTaskPanel({
  plan,
  onBack,
  baseUrl,
  token,
  onStartDay,
}: {
  plan: boolean;
  onBack: () => void;
  baseUrl: string;
  token: string;
  onStartDay?: (day: TrainingPlanDayDto) => void;
}) {
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollToTop = useCallback(
    () => scroll.current?.scrollTo({ y: 0, animated: false }),
    [],
  );
  return (
    <ScrollView
      ref={scroll}
      style={s.screen}
      contentContainerStyle={s.content}
      keyboardShouldPersistTaps="handled"
    >
      <MobileBackHeader onBack={onBack} />
      <Text accessibilityRole="header" style={s.title}>
        {plan ? "Kế hoạch tập bằng AI" : "Báo sự cố thiết bị"}
      </Text>
      {plan ? (
        <TrainingPlanPanel
          baseUrl={baseUrl}
          token={token}
          onStepChange={scrollToTop}
          onStartDay={onStartDay}
        />
      ) : (
        <IncidentPanel baseUrl={baseUrl} token={token} />
      )}
    </ScrollView>
  );
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.canvas },
  content: { padding: 20, gap: 16, paddingBottom: 48 },
  title: { color: C.white, fontSize: 28, fontWeight: "800" },
});
