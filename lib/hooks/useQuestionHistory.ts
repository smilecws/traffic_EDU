"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getQuestionHistory,
  recordQuestionAttempt,
} from "@/lib/services/questionHistoryService";

const HISTORY_KEY = ["questionHistory"];

/** 문제별 누적 시도/정답 조회 + 기록 (localStorage). */
export function useQuestionHistory() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: HISTORY_KEY,
    queryFn: () => getQuestionHistory(),
  });

  const record = useMutation({
    mutationFn: async (input: { questionId: string; correct: boolean }) =>
      recordQuestionAttempt(input.questionId, input.correct),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: HISTORY_KEY }),
  });

  return { ...query, recordQuestionAttempt: record.mutate };
}
