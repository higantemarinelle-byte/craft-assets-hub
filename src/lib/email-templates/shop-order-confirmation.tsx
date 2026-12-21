import React from 'react'
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

// Built only from what the shop knows about the order (reference, item names
// and prices, totals, pickup label or delivery area). Never add the buyer's
// name, address or any other text typed at checkout: this email goes to an
// address typed into a public form.

interface Props {
  reference?: string
  items?: Item[]
  subtotal?: string
  deliveryFee?: string
  total?: string
  fulfilment?: string
  place?: string
  orderUrl?: string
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
  const orderUrl = has(props.orderUrl) ? props.orderUrl : 'https://craftandcling.shop/shop/track'
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>{`We got your order${has(props.reference) ? ` ${props.reference}` : ''}. Pay by QR to confirm it.`}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Text style={brand}>Craft Shop by Craft &amp; Cling</Text>
          <Heading style={h1}>Thank you for your order</Heading>
          <Text style={text}>We have your order and we are holding your items. It is confirmed once we receive your payment.</Text>

          {has(props.reference) ? (
            <Section style={referenceBox}>
              <Text style={referenceLabel}>Your order reference</Text>
              <Text style={referenceStyle}>{props.reference}</Text>
            </Section>
          ) : null}

          <Heading as="h2" style={h2}>Your order</Heading>
          <Items items={items} />
          {has(props.subtotal) ? <Row label="Subtotal" value={props.subtotal} /> : null}
          {has(props.fulfilment) ? (
            <Row label={props.fulfilment} value={[props.place, props.deliveryFee].filter(has).join(' · ') || props.fulfilment} />
          ) : null}
          {has(props.total) ? (
            <Text style={totalRow}>
              <span style={label}>Total to pay</span>
              <br />
              {props.total}
            </Text>
          ) : null}

          <Hr style={hr} />
          <Heading as="h2" style={h2}>How to pay</Heading>
          <Text style={text}>1. Open your order page and scan the QR code with your banking or e-wallet app.</Text>
          <Text style={text}>
            2. Pay the exact total{has(props.total) ? ` of ${props.total}` : ''}
            {has(props.reference) ? ` and put ${props.reference} in the payment note` : ''}.
          </Text>
          <Text style={text}>3. Enter your payment reference number on the order page. A screenshot helps us match it faster.</Text>
          <Section style={buttonWrap}>
            <Button href={orderUrl} style={button}>
              Open my order
            </Button>
          </Section>
          <Text style={text}>The page asks for this email address to show your order.</Text>

          <Hr style={hr} />
          <Text style={text}>Questions? Just reply to this email.</Text>
          <Text style={tagline}>Crafted with care. Made to cling.</Text>
          <Text style={footer}>You're receiving this because an order was placed with this email address at craftandcling.shop.</Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: Email,
  subject: (data: Record<string, any>) => {
    const reference = typeof data['reference'] === 'string' ? data['reference'].trim() : ''
    return `Your order${reference ? ` ${reference}` : ''}: pay by QR to confirm – Craft & Cling`
  },
  displayName: 'Craft Shop: order confirmation',
  previewData: {
    reference: 'SHOP-TEST-0000',
    items: [{ name: 'TEST T-shirt', variant: '2XL', quantity: 2, unitPrice: '₱700', lineTotal: '₱1,400' }],
    subtotal: '₱1,400',
    deliveryFee: '',
    total: '₱1,400',
    fulfilment: 'Pickup',
    place: 'TEST Pick up in Angeles',
    orderUrl: 'https://craftandcling.shop/shop/order/SHOP-TEST-0000',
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
