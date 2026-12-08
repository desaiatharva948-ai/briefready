import type { NextFunction, Request, Response } from "express";
import { MAX_INPUT_CHARS } from "../types";
import type { ApiError, AnalyzeRequest } from "../types";

/** Rejects bad input. On success puts the trimmed text in res.locals.requestText. */
export function validateInput(req: Request, res: Response, next: NextFunction) {
  const body = req.body as Partial<AnalyzeRequest> | undefined;
  const text = body?.requestText;

  if (typeof text !== "string" || text.trim().length === 0) {
    const err: ApiError = {
      error: "Paste a client request to analyse.",
      code: "INPUT_EMPTY",
    };
    return res.status(400).json(err);
  }

  const trimmed = text.trim();
  if (trimmed.length > MAX_INPUT_CHARS) {
    const err: ApiError = {
      error: `Request is too long. The limit is ${MAX_INPUT_CHARS} characters.`,
      code: "INPUT_TOO_LONG",
    };
    return res.status(400).json(err);
  }

  res.locals.requestText = trimmed;
  next();
}