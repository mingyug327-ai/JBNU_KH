"use client";

import {
  collection,
  doc,
  onSnapshot,
  query,
  type QueryConstraint,
} from "firebase/firestore";
import { useEffect, useState } from "react";
import { clientDb, firebaseConfigured } from "@/lib/firebase/client";

interface ListState<T> {
  data: T[] | null;
  error: string | null;
}

/** 컬렉션을 실시간으로 읽는다. constraints는 key가 바뀔 때만 다시 구독한다. */
export function useCollection<T extends { id: string }>(
  path: string,
  constraints: QueryConstraint[],
  key: string,
): ListState<T> {
  const [state, setState] = useState<ListState<T> & { key: string | null }>({ data: null, error: null, key: null });

  useEffect(() => {
    if (!firebaseConfigured) return;
    return onSnapshot(
      query(collection(clientDb(), path), ...constraints),
      (snap) =>
        setState({ data: snap.docs.map((d) => ({ ...d.data(), id: d.id }) as T), error: null, key: path + key }),
      () => setState({ data: [], error: "목록을 불러오지 못했어요.", key: path + key }),
    );
    // constraints는 key로 대신 비교한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, key]);

  if (!firebaseConfigured) return { data: [], error: "사이트 설정이 아직 끝나지 않았어요." };
  if (state.key !== path + key) return { data: null, error: null };
  return { data: state.data, error: state.error };
}

interface DocState<T> {
  data: T | null | undefined;
  error: string | null;
}

/** 문서 하나를 실시간으로 읽는다. undefined는 불러오는 중, null은 없음. */
export function useDocument<T extends { id: string }>(path: string, id: string | undefined): DocState<T> {
  const [state, setState] = useState<DocState<T> & { key: string | null }>({ data: undefined, error: null, key: null });
  const key = `${path}/${id}`;

  useEffect(() => {
    if (!firebaseConfigured || !id) return;
    return onSnapshot(
      doc(clientDb(), path, id),
      (snap) => setState({ data: snap.exists() ? ({ ...snap.data(), id: snap.id } as T) : null, error: null, key }),
      () => setState({ data: null, error: "불러오지 못했어요.", key }),
    );
  }, [path, id, key]);

  if (!firebaseConfigured) return { data: null, error: "사이트 설정이 아직 끝나지 않았어요." };
  if (state.key !== key) return { data: undefined, error: null };
  return { data: state.data, error: state.error };
}
