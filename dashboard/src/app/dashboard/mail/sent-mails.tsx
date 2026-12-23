import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"

export type SentMail = {
    id: number
    subject: string
    money: number
    gold: number
    template_id: number | null
    stack_count: number | null
    recipient_ids: number[] | null
    sent_count: number
    created_by: string
    created_at: string
    finished_at: string | null
}

function gift(mail: SentMail): string {
    const parts = [
        mail.money > 0 ? `${mail.money.toLocaleString("vi-VN")} money` : "",
        mail.gold > 0 ? `${mail.gold.toLocaleString("vi-VN")} gold` : "",
        mail.template_id ? `item ${mail.template_id} × ${mail.stack_count}` : "",
    ].filter(Boolean)
    return parts.join(", ") || "Text only"
}

export function SentMails({ mails }: { mails: SentMail[] }) {
    if (mails.length === 0) {
        return <p className="text-muted-foreground">No system mail yet.</p>
    }
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Gift</TableHead>
                    <TableHead>To</TableHead>
                    <TableHead className="text-right">Delivered</TableHead>
                    <TableHead>State</TableHead>
                    <TableHead>By</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {mails.map(mail => (
                    <TableRow key={mail.id}>
                        <TableCell>
                            {new Date(mail.created_at).toLocaleString("vi-VN")}
                        </TableCell>
                        <TableCell>{mail.subject}</TableCell>
                        <TableCell>{gift(mail)}</TableCell>
                        <TableCell>
                            {mail.recipient_ids
                                ? `${mail.recipient_ids.length} listed`
                                : "Everyone"}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                            {mail.sent_count.toLocaleString("vi-VN")}
                        </TableCell>
                        <TableCell>
                            {mail.finished_at ? "Done" : "Sending"}
                        </TableCell>
                        <TableCell>{mail.created_by}</TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    )
}
