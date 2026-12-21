import React from 'react'
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

// Order facts and what staff entered (courier, tracking number) only. Never
// add the buyer's name, address or staff notes.

interface Props {
  reference?: string
  headline?: string
  text?: string
  place?: string
  courier?: string
  trackingNumber?: string
  total?: string
  orderUrl?: string
}

const has = (value?: string | null): value is string => typeof value === 'string' && value.trim() !== ''

const Row = ({ label: name, value }: { label: string; value: string }) => (
  <Text style={row}>
    <span style={label}>{name}</span>
    <br />
    {value}
  </Text>
)

const Email = (props: Props) => {
  const headline = has(props.headline) ? props.headline : 'An update on your order'
  const orderUrl = has(props.orderUrl) ? props.orderUrl : 'https://craftandcling.shop/shop/track'
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>{`${headline}${has(props.reference) ? ` (${props.reference})` : ''}`}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Text style={brand}>Craft Shop by Craft &amp; Cling</Text>
          <Heading style={h1}>{headline}</Heading>
          {has(props.text) ? <Text style={text}>{props.text}</Text> : null}

          {has(props.reference) ? (
            <Section style={referenceBox}>
              <Text style={referenceLabel}>Your order reference</Text>
              <Text style={referenceStyle}>{props.reference}</Text>
            </Section>
          ) : null}

          {has(props.place) ? <Row label="Pickup" value={props.place} /> : null}
          {has(props.courier) ? <Row label="Courier" value={props.courier} /> : null}
          {has(props.trackingNumber) ? <Row label="Tracking number" value={props.trackingNumber} /> : null}
          {has(props.total) ? <Row label="Order total" value={props.total} /> : null}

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
    const headline = typeof data['headline'] === 'string' && data['headline'].trim() ? data['headline'].trim() : 'An update on your order'
    const reference = typeof data['reference'] === 'string' ? data['reference'].trim() : ''
    return `${headline}${reference ? ` (${reference})` : ''} – Craft & Cling`
  },
  displayName: 'Craft Shop: order status update',
  previewData: {
    reference: 'SHOP-TEST-0000',
    headline: 'Your order is on its way',
    text: 'We have handed your order to the courier.',
    place: '',
    courier: 'TEST Courier',
    trackingNumber: 'TEST123456',
    total: '₱1,400',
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
const buttonWrap = { margin: '18px 0 6px' }
const button = { backgroundColor: PINK, color: '#ffffff', fontSize: '15px', fontWeight: 700, textDecoration: 'none', borderRadius: '999px', padding: '12px 22px' }
const hr = { borderColor: '#e6e8ea', margin: '20px 0' }
const tagline = { fontSize: '14px', fontWeight: 700, color: INK, margin: '0 0 6px' }
const footer = { fontSize: '12px', lineHeight: '18px', color: '#5b6670', margin: '0' }
