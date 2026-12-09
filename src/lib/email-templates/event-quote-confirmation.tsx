import React from 'react'
import { Body, Container, Head, Heading, Hr, Html, Link, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

// Structured fields only. Never add notes, theme, venue or item detail here:
// this email goes to an address typed into a public form.

interface Item {
  item?: string
  sizes?: string[]
  qty?: number | null
}

interface Props {
  reference?: string
  firstName?: string
  service?: string
  package?: string
  eventDate?: string
  startTime?: string
  city?: string
  items?: Item[]
  prints?: string[]
}

const MESSENGER_URL = 'https://m.me/61592717243439'
const has = (value?: string | null): value is string => typeof value === 'string' && value.trim() !== ''

const itemLine = (item: Item): string => {
  const sizes = (item.sizes ?? []).filter(Boolean)
  return [item.item ?? '', sizes.length > 0 ? sizes.join(', ') : '', item.qty ? `Qty ${item.qty}` : '']
    .filter((part) => part !== '')
    .join(' · ')
}

const Row = ({ label: name, value }: { label: string; value: string }) => (
  <Text style={row}>
    <span style={label}>{name}</span>
    <br />
    {value}
  </Text>
)

const Email = (props: Props) => {
  const items = (props.items ?? []).filter((item) => has(item.item))
  const prints = (props.prints ?? []).filter(Boolean)
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>{`We got your quote request${has(props.reference) ? ` ${props.reference}` : ''}`}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Text style={brand}>Craft &amp; Cling</Text>
          <Heading style={h1}>{has(props.firstName) ? `Hi ${props.firstName},` : 'Hi there,'}</Heading>
          <Text style={text}>Thank you for your quote request. We have it and it is with our team.</Text>

          {has(props.reference) ? (
            <Section style={referenceBox}>
              <Text style={referenceLabel}>Your reference number</Text>
              <Text style={referenceStyle}>{props.reference}</Text>
            </Section>
          ) : null}

          <Heading as="h2" style={h2}>Your request</Heading>
          {has(props.service) ? <Row label="Service" value={props.service} /> : null}
          {has(props.package) ? <Row label="Package" value={props.package} /> : null}
          {has(props.eventDate) ? <Row label="Event date" value={props.eventDate} /> : null}
          {has(props.startTime) ? <Row label="Start time" value={props.startTime} /> : null}
          {has(props.city) ? <Row label="City" value={props.city} /> : null}
          {items.length > 0 ? (
            <Text style={row}>
              <span style={label}>Items</span>
              {items.map((item, index) => (
                <React.Fragment key={index}>
                  <br />
                  {itemLine(item)}
                </React.Fragment>
              ))}
            </Text>
          ) : null}
          {prints.length > 0 ? <Row label="Photo booth prints" value={prints.join(', ')} /> : null}

          <Hr style={hr} />
          <Heading as="h2" style={h2}>What happens next</Heading>
          <Text style={text}>We'll check our availability and reply to this email address with a quote.</Text>
          <Text style={text}>
            Need to change something? Reply to this email or message us on Facebook Messenger:{' '}
            <Link href={MESSENGER_URL} style={link}>
              {MESSENGER_URL}
            </Link>
          </Text>

          <Hr style={hr} />
          <Text style={tagline}>Crafted with care. Made to cling.</Text>
          <Text style={footer}>You're receiving this because you requested a quote at craftandcling.shop.</Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: Email,
  subject: (data: Record<string, any>) => {
    const reference = typeof data['reference'] === 'string' ? data['reference'].trim() : ''
    return `We got your quote request${reference ? ` ${reference}` : ''} – Craft & Cling`
  },
  displayName: 'Event quote: customer confirmation',
  previewData: {
    reference: 'EQ-TEST-0000',
    firstName: 'TEST',
    service: 'Pick & Press booth',
    package: 'Signature',
    eventDate: 'Sat, 12 December 2026',
    startTime: '3:00 PM',
    city: 'Angeles',
    items: [
      { item: 'TEST Tote bag', sizes: [], qty: 60 },
      { item: 'TEST Shirt', sizes: ['S', 'M', 'L'], qty: 40 },
    ],
    prints: ['4R print'],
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
const link = { color: PINK, textDecoration: 'underline' }
const hr = { borderColor: '#e6e8ea', margin: '20px 0' }
const tagline = { fontSize: '14px', fontWeight: 700, color: INK, margin: '0 0 6px' }
const footer = { fontSize: '12px', lineHeight: '18px', color: '#5b6670', margin: '0' }
