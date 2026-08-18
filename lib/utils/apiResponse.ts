import { NextRequest, NextResponse } from 'next/server';
import type { ApiSuccessResponse, ApiErrorResponse } from '@/types';
import logger from './logger';

export function successResponse<T>(
  data: T,
  meta?: ApiSuccessResponse<T>['meta'],
  status = 200,
  req?: NextRequest,
) {
  const body: ApiSuccessResponse<T> = { success: true, data };
  if (meta) body.meta = meta;

  logger.info({ status, meta, route: req?.nextUrl.pathname }, 'outgoing success');

  return NextResponse.json(body, { status });
}

export function errorResponse(
  code: string,
  message: string,
  status = 400,
  fields?: Record<string, string>,
  req?: NextRequest,
) {
  const body: ApiErrorResponse = {
    success: false,
    error: { code, message },
  };
  if (fields) body.error.fields = fields;

  logger.error({ status, code, message, fields, route: req?.nextUrl.pathname }, 'outgoing error');

  return NextResponse.json(body, { status });
}

export function paginatedResponse<T>(
  data: T[],
  total: number,
  page: number,
  limit: number,
  req?: NextRequest,
) {
  return successResponse(data, { page, limit, total, totalPages: Math.ceil(total / limit) }, 200, req);
}
