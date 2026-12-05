import { vi } from 'vitest'

// No test writes analytics. Route tests assert on these mocks instead:
//   import { record } from '@/lib/analytics'; expect(record).toHaveBeenCalledWith(...)
vi.mock('@/lib/analytics', () => ({ record: vi.fn(), linkVisitor: vi.fn() }))
