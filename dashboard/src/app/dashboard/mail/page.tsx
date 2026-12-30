"use client"

import { GiftForm } from "@/app/dashboard/mail/gift-form"
import { SentMails } from "@/app/dashboard/mail/sent-mails"

export default function MailPage() {
    return (
        <div className="space-y-6">
            <GiftForm />
            <SentMails />
        </div>
    )
}
