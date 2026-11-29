/**
 * Tên cookie xác thực và thời hạn sống của access/refresh token.
 *
 * Giá trị max-age phải khớp JWT_EXPIRES_IN (mặc định 15 phút) và
 * JWT_REFRESH_EXPIRES_IN (mặc định 7 ngày) trong .env.
 */

export const ACCESS_TOKEN_COOKIE = 'erp_access_token';
export const REFRESH_TOKEN_COOKIE = 'erp_refresh_token';

/** 15 phút, khớp với JWT_EXPIRES_IN mặc định */
export const ACCESS_TOKEN_MAX_AGE = 15 * 60 * 1000;

/** 7 ngày, khớp với JWT_REFRESH_EXPIRES_IN mặc định */
export const REFRESH_TOKEN_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
