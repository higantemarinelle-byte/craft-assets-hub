import type { ComponentType } from 'react'
import { template as eventQuoteConfirmation } from './event-quote-confirmation'
import { template as eventQuoteOwnerAlert } from './event-quote-owner-alert'
import { template as shopOrderConfirmation } from './shop-order-confirmation'
import { template as shopOrderOwnerAlert } from './shop-order-owner-alert'
import { template as shopOrderStatus } from './shop-order-status'

export interface TemplateEntry {
  component: ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  /** Fixed recipient — overrides caller-provided recipientEmail when set. */
  to?: string
}

/**
 * Template registry — maps template names to their React Email components.
 * Import and register new templates here after creating them in this directory.
 *
 * Example:
 *   import { template as welcomeTemplate } from './welcome'
 *   // then add to TEMPLATES: 'welcome': welcomeTemplate
 */
export const TEMPLATES: Record<string, TemplateEntry> = {
  'event-quote-owner-alert': eventQuoteOwnerAlert,
  'event-quote-confirmation': eventQuoteConfirmation,
  'shop-order-confirmation': shopOrderConfirmation,
  'shop-order-owner-alert': shopOrderOwnerAlert,
  'shop-order-status': shopOrderStatus,
}
