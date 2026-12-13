import { useQuery } from "@tanstack/react-query";

import { queryKeys, type QueryContext } from "@/lib/query-keys";

import { chargesApi } from "./api";

export function useChargeDefinitionActivity(
  context: QueryContext,
  definitionId: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: queryKeys.charges.definitionActivity(context, definitionId),
    queryFn: () => chargesApi.definitionActivity(definitionId),
    enabled: enabled && Boolean(definitionId),
  });
}
