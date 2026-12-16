import { Suspense } from 'react';

import { JoinPage } from '../../../src/modules/auth';

export default function JoinRouterPage() {
  return (
    <Suspense fallback={null}>
      <JoinPage/>
    </Suspense>
  )
}