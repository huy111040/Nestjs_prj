/**
 * Đánh dấu endpoint trả stream (như SSE) để bỏ qua TransformInterceptor.
 */

import { SetMetadata } from '@nestjs/common';

export const SKIP_TRANSFORM_KEY = 'skipTransform';

export const SkipTransform = () => SetMetadata(SKIP_TRANSFORM_KEY, true);

