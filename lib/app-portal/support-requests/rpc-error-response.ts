import { NextResponse } from "next/server";
import {
  classifySupportRpcError,
  supportRpcHttpStatus,
  type SupportRequestErrorCode,
} from "./error-codes";

export function supportRpcJsonError(
  message: string | null | undefined,
  fallback: SupportRequestErrorCode = "read_failed",
): NextResponse {
  const classified = classifySupportRpcError(message);
  const code = classified === "read_failed" && fallback !== "read_failed" ? fallback : classified;
  return NextResponse.json(
    { error: code, error_code: code },
    { status: supportRpcHttpStatus(code) },
  );
}
