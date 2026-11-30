const contactEmail = 'facturaja748@gmail.com'
const contactPhones = [
  { display: '+258 85 389 4337', href: '+258853894337' },
  { display: '+258 84 926 1605', href: '+258849261605' },
]

export function ContactDetails({ className = '' }: { className?: string }) {
  return (
    <address className={`grid gap-2 not-italic text-sm text-ink-600 ${className}`}>
      <p>
        E-mail:{' '}
        <a className="break-all font-medium text-ink-800 underline underline-offset-2" href={`mailto:${contactEmail}`}>
          {contactEmail}
        </a>
      </p>
      <div className="grid gap-1">
        <span className="font-medium text-ink-700">Telemóvel:</span>
        {contactPhones.map((phone) => (
          <a className="w-fit font-medium text-ink-800 underline underline-offset-2" href={`tel:${phone.href}`} key={phone.href}>
            {phone.display}
          </a>
        ))}
      </div>
    </address>
  )
}
