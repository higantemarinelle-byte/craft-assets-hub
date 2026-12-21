import React from 'react'
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

// Order facts only (reference, items, totals, pickup or area). The buyer's
// name, mobile and address are read in the admin, not mailed.

interface Props {
  reference?: string
  items?: Item[]
  subtotal?: string
  deliveryFee?: string
  total?: string
  fulfilment?: string
  place?: string
  placedAt?: string
  adminUrl?: string
}

interface Item {
  name?: string
  variant?: string
  quantity?: number
  unitPrice?: string
  lineTotal?: string
}

const has = (value?: string | null): value is string => typeof value === 'string' && value.trim() !== ''

const Row = ({ label: name, value }: { label: string; value: string }) => (
  <Text style={row}>
    <span style={label}>{name}</span>
    <br />
    {value}
  </Text>
)

const Items = ({ items }: { items: Item[] }) => (
  <>
    {items.map((item, index) => (
      <Text style={row} key={index}>
        {item.name}
        {has(item.variant) ? ` (${item.variant})` : ''}
        <br />
        <span style={label}>
          {item.quantity ?? 1} × {item.unitPrice ?? ''} = {item.lineTotal ?? ''}
        </span>
      </Text>
    ))}
  </>
)

const Email = (props: Props) => {
  const items = (props.items ?? []).filter((item) => has(item.name))
  const adminUrl = has(props.adminUrl) ? props.adminUrl : 'https://craftandcling.shop/portal-admin'
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>{`New shop order ${props.reference ?? ''} for ${props.total ?? ''}, waiting for payment`}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Text style={brand}>Craft Shop by Craft &amp; Cling</Text>
          <Heading style={h1}>New shop order</Heading>
          <Section style={referenceBox}>
            <Text style={referenceLabel}>Waiting for payment</Text>
            <Text style={referenceStyle}>{has(props.reference) ? props.reference : '—'}</Text>
          </Section>

          <Section style={buttonWrap}>
            <Button href={adminUrl} style={button}>
              Open the order
            </Button>
          </Section>

          <Hr style={hr} />
          <Heading as="h2" style={h2}>Order</Heading>
          <Items items={items} />
          {has(props.subtotal) ? <Row label="Subtotal" value={props.subtotal} /> : null}
          {has(props.fulfilment) ? (
            <Row label={props.fulfilment} value={[props.place, props.deliveryFee].filter(has).join(' · ') || props.fulfilment} />
          ) : null}
          {has(props.total) ? (
            <Text style={totalRow}>
              <span style={label}>Total</span>
              <br />
              {props.total}
            </Text>
          ) : null}
          {has(props.placedAt) ? <Row label="Placed" value={`${props.placedAt} (Manila time)`} /> : null}

          <Hr style={hr} />
          <Text style={text}>The customer's name, mobile and address are on the order in the admin. Replying to this email writes to the customer.</Text>
          <Text style={footer}>Sent because an order was placed at craftandcling.shop.</Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: Email,
  subject: (data: Record<string, any>) => {
    const reference = typeof data['reference'] === 'string' ? data['reference'].trim() : ''
    const total = typeof data['total'] === 'string' ? data['total'].trim() : ''
    return `New shop order${reference ? ` ${reference}` : ''}${total ? ` – ${total}` : ''}`
  },
  displayName: 'Craft Shop: owner alert',
  to: 'craftandcling.admin@gmail.com',
  previewData: {
    reference: 'SHOP-TEST-0000',
    items: [{ name: 'TEST T-shirt', variant: '2XL', quantity: 2, unitPrice: '₱700', lineTotal: '₱1,400' }],
    subtotal: '₱1,400',
    deliveryFee: 'Free',
    total: '₱1,400',
    fulfilment: 'Delivery',
    place: 'TEST Pampanga',
    placedAt: '21 Dec 2026, 5:17 pm',
    adminUrl: 'https://craftandcling.shop/portal-admin',
  },
} satisfies TemplateEntry

const INK = '#1C242C'
const PINK = '#EE2086'
const fontFamily = 'Lato, Arial, sans-serif'

const main = { backgroundColor: '#ffffff', fontFamily, color: INK }
const container = { padding: '24px 24px 32px', maxWidth: '560px' }
const brand = { fontSize: '13px', fontWeight: 700, letterSpacing: '1.5px', textTransform: 'uppercase' as const, color: PINK, margin: '0 0 12px' }
const h1 = { fontSize: '22px', lineHeight: '28px', fontWeight: 700, color: INK, margin: '0 0 8px' }
const h2 = { fontSize: '13px', fontWeight: 700, letterSpacing: '1px', textTransform: 'uppercase' as const, color: PINK, margin: '0 0 10px' }
const text = { fontSize: '15px', lineHeight: '23px', color: INK, margin: '0 0 12px' }
const referenceBox = { borderLeft: `4px solid ${PINK}`, padding: '4px 0 4px 16px', margin: '16px 0 24px' }
const referenceLabel = { fontSize: '12px', color: '#5b6670', margin: '0' }
const referenceStyle = { fontSize: '30px', lineHeight: '36px', fontWeight: 700, color: INK, margin: '2px 0 0' }
const row = { fontSize: '15px', lineHeight: '22px', color: INK, margin: '0 0 10px' }
const label = { fontSize: '12px', color: '#5b6670' }
const totalRow = { fontSize: '18px', lineHeight: '26px', fontWeight: 700, color: INK, margin: '0 0 10px' }
const buttonWrap = { margin: '18px 0 6px' }
const button = { backgroundColor: PINK, color: '#ffffff', fontSize: '15px', fontWeight: 700, textDecoration: 'none', borderRadius: '999px', padding: '12px 22px' }
const hr = { borderColor: '#e6e8ea', margin: '20px 0' }
const tagline = { fontSize: '14px', fontWeight: 700, color: INK, margin: '0 0 6px' }
const footer = { fontSize: '12px', lineHeight: '18px', color: '#5b6670', margin: '0' }
