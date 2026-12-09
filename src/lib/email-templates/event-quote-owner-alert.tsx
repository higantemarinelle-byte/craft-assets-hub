import React from 'react'
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Item {
  item?: string
  sizes?: string[]
  qty?: number | null
  detail?: string
}

interface Props {
  id?: string
  reference?: string
  name?: string
  email?: string
  phone?: string
  eventType?: string
  eventDate?: string
  startTime?: string
  venue?: string
  city?: string
  service?: string
  package?: string
  theme?: string
  expectedGuests?: number | null
  items?: Item[]
  prints?: string[]
  notes?: string
  sourcePage?: string
  createdAt?: string
}

const DASH = '—'
const show = (value: unknown): string => {
  if (value === null || value === undefined) return DASH
  const text = String(value).trim()
  return text === '' ? DASH : text
}
const list = (values?: string[]): string => {
  const clean = (values ?? []).map((v) => String(v).trim()).filter(Boolean)
  return clean.length > 0 ? clean.join(', ') : DASH
}

const Field = ({ label: name, value }: { label: string; value: string }) => (
  <Text style={field}>
    <span style={label}>{name}</span>
    <br />
    {value}
  </Text>
)

const Email = (props: Props) => {
  const items = props.items ?? []
  const adminUrl = props.id
    ? `https://craftandcling.shop/portal-admin/event-quotes/${encodeURIComponent(props.id)}`
    : 'https://craftandcling.shop/portal-admin/event-quotes'
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>{`New event quote request ${show(props.reference)} from ${show(props.name)}`}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Text style={brand}>Craft &amp; Cling</Text>
          <Heading style={h1}>New event quote request</Heading>
          <Text style={referenceStyle}>{show(props.reference)}</Text>

          <Section style={buttonWrap}>
            <Button href={adminUrl} style={button}>
              Open in admin
            </Button>
          </Section>

          <Hr style={hr} />
          <Heading as="h2" style={h2}>Customer</Heading>
          <Field label="Name" value={show(props.name)} />
          <Field label="Email" value={show(props.email)} />
          <Field label="Phone" value={show(props.phone)} />

          <Hr style={hr} />
          <Heading as="h2" style={h2}>Event</Heading>
          <Field label="Event type" value={show(props.eventType)} />
          <Field label="Event date" value={show(props.eventDate)} />
          <Field label="Start time" value={show(props.startTime)} />
          <Field label="Venue" value={show(props.venue)} />
          <Field label="City" value={show(props.city)} />
          <Field label="Service" value={show(props.service)} />
          <Field label="Package" value={show(props.package)} />
          <Field label="Theme" value={show(props.theme)} />
          <Field label="Expected guests" value={show(props.expectedGuests)} />

          <Hr style={hr} />
          <Heading as="h2" style={h2}>Items</Heading>
          {items.length === 0 ? (
            <Text style={field}>{DASH}</Text>
          ) : (
            items.map((item, index) => (
              <Text key={index} style={itemBox}>
                <strong>{show(item.item)}</strong>
                <br />
                <span style={label}>Sizes</span> {list(item.sizes)}
                <br />
                <span style={label}>Qty</span> {show(item.qty)}
                <br />
                <span style={label}>Detail</span> {show(item.detail)}
              </Text>
            ))
          )}
          <Field label="Photo booth prints" value={list(props.prints)} />

          <Hr style={hr} />
          <Heading as="h2" style={h2}>Notes</Heading>
          <Text style={{ ...field, whiteSpace: 'pre-wrap' as const }}>{show(props.notes)}</Text>

          <Hr style={hr} />
          <Field label="Source page" value={show(props.sourcePage)} />
          <Field label="Created" value={show(props.createdAt)} />

          <Text style={footer}>Reply to this email to answer the customer directly.</Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: Email,
  subject: (data: Record<string, any>) =>
    `New event quote request ${show(data['reference'])} – ${show(data['name'])}, ${show(data['eventDate'])}`,
  displayName: 'Event quote: owner alert',
  to: 'craftandcling.admin@gmail.com',
  previewData: {
    id: '00000000-0000-4000-8000-000000000000',
    reference: 'EQ-TEST-0000',
    name: 'TEST Customer',
    email: 'test@example.com',
    phone: '0917 000 0000',
    eventType: 'TEST Birthday',
    eventDate: 'Sat, 12 December 2026',
    startTime: '3:00 PM',
    venue: 'TEST Venue',
    city: 'Angeles',
    service: 'Pick & Press booth',
    package: 'Signature',
    theme: 'TEST theme',
    expectedGuests: 100,
    items: [
      { item: 'TEST Tote bag', sizes: [], qty: 60, detail: 'TEST detail' },
      { item: 'TEST Shirt', sizes: ['S', 'M', 'L'], qty: 40, detail: '' },
    ],
    prints: ['4R print'],
    notes: 'TEST — this is sample data, not a real request.',
    sourcePage: '/quote',
    createdAt: '9 Dec 2026, 11:30 am (Manila time)',
  },
} satisfies TemplateEntry

const INK = '#1C242C'
const PINK = '#EE2086'
const fontFamily = 'Lato, Arial, sans-serif'

const main = { backgroundColor: '#ffffff', fontFamily, color: INK }
const container = { padding: '24px 24px 32px', maxWidth: '560px' }
const brand = { fontSize: '13px', fontWeight: 700, letterSpacing: '1.5px', textTransform: 'uppercase' as const, color: PINK, margin: '0 0 12px' }
const h1 = { fontSize: '22px', lineHeight: '28px', fontWeight: 700, color: INK, margin: '0 0 4px' }
const h2 = { fontSize: '13px', fontWeight: 700, letterSpacing: '1px', textTransform: 'uppercase' as const, color: PINK, margin: '0 0 10px' }
const referenceStyle = { fontSize: '18px', fontWeight: 700, color: INK, margin: '0 0 16px' }
const buttonWrap = { margin: '0 0 8px' }
const button = { backgroundColor: PINK, color: '#ffffff', fontFamily, fontSize: '15px', fontWeight: 700, textDecoration: 'none', borderRadius: '6px', padding: '12px 22px' }
const hr = { borderColor: '#e6e8ea', margin: '20px 0' }
const field = { fontSize: '15px', lineHeight: '22px', color: INK, margin: '0 0 10px' }
const label = { fontSize: '12px', color: '#5b6670' }
const itemBox = { ...field, borderLeft: `3px solid ${PINK}`, paddingLeft: '12px', margin: '0 0 12px' }
const footer = { fontSize: '13px', lineHeight: '20px', color: '#5b6670', margin: '20px 0 0' }
