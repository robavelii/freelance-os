import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Image,
} from "@react-pdf/renderer";

// Decimal type from Prisma - using number | string for compatibility
type DecimalValue = number | string | { toString(): string };

// Types for invoice data
export interface InvoiceItem {
  id: string;
  description: string;
  quantity: DecimalValue;
  price: DecimalValue;
  amount: DecimalValue;
}

export interface Client {
  id: string;
  name: string;
  email: string | null;
  company: string | null;
  address: string | null;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  status: string;
  issueDate: Date;
  dueDate: Date;
  totalAmount: DecimalValue;
  currency: string;
  items: InvoiceItem[];
  client: Client;
}

export interface UserInfo {
  businessName: string | null;
  businessAddress: string | null;
  logoUrl: string | null;
}

export interface InvoicePDFProps {
  invoice: Invoice;
  user: UserInfo;
}

/** Coral, the app's system (design.md), as hex: react-pdf has no oklch. */
const C = {
  paper: "#fdfbf8", // cotton
  ink: "#1d1614",
  ink2: "#312926",
  muted: "#615955", // ink-3
  rule: "#d9d3cf",
  paid: "#ba4a34",
  error: "#be2323",
};

// Styles for the PDF document
const styles = StyleSheet.create({
  page: {
    padding: 48,
    fontSize: 10,
    fontFamily: "Helvetica",
    color: C.ink,
    backgroundColor: C.paper,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 36,
  },
  logoContainer: {
    width: 120,
    height: 50,
  },
  logo: {
    maxWidth: 120,
    maxHeight: 50,
    objectFit: "contain",
  },
  businessInfo: {
    textAlign: "right",
  },
  businessName: {
    fontSize: 14,
    fontFamily: "Helvetica-Bold",
    marginBottom: 4,
  },
  businessAddress: {
    color: C.muted,
    lineHeight: 1.4,
  },
  invoiceTitle: {
    fontSize: 22,
    fontFamily: "Helvetica-Bold",
    letterSpacing: -0.4,
  },
  invoiceDetails: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 30,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.rule,
  },
  detailsColumn: {
    width: "45%",
  },
  label: {
    fontSize: 8.5,
    color: C.muted,
    marginBottom: 2,
  },
  value: {
    fontSize: 10.5,
    marginBottom: 8,
  },
  clientName: {
    fontSize: 12,
    fontFamily: "Helvetica-Bold",
    marginBottom: 4,
  },
  table: {
    marginBottom: 24,
  },
  tableHeader: {
    flexDirection: "row",
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: C.muted,
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: C.rule,
  },
  descriptionCol: {
    width: "50%",
  },
  quantityCol: {
    width: "15%",
    textAlign: "right",
  },
  priceCol: {
    width: "17.5%",
    textAlign: "right",
  },
  amountCol: {
    width: "17.5%",
    textAlign: "right",
  },
  headerText: {
    fontSize: 8.5,
    color: C.muted,
  },
  cellText: {
    fontSize: 10,
  },
  totalsSection: {
    alignItems: "flex-end",
    marginBottom: 30,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginBottom: 4,
    width: 220,
  },
  totalLabel: {
    width: 100,
    textAlign: "right",
    paddingRight: 10,
    color: C.muted,
  },
  totalValue: {
    width: 120,
    textAlign: "right",
  },
  grandTotal: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1.5,
    borderTopColor: C.ink,
    width: 220,
  },
  grandTotalLabel: {
    width: 100,
    textAlign: "right",
    paddingRight: 10,
    fontSize: 12,
    fontFamily: "Helvetica-Bold",
  },
  grandTotalValue: {
    width: 120,
    textAlign: "right",
    fontSize: 14,
    fontFamily: "Helvetica-Bold",
  },
  footer: {
    position: "absolute",
    bottom: 40,
    left: 48,
    right: 48,
    textAlign: "center",
    color: C.muted,
    fontSize: 9,
    borderTopWidth: 1,
    borderTopColor: C.rule,
    paddingTop: 10,
  },
  statusBadge: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 4,
    borderWidth: 1,
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
  },
});

// Currency formatting helper
const currencySymbols: Record<string, string> = {
  USD: "$",
  EUR: "€",
  GBP: "£",
  JPY: "¥",
  CAD: "C$",
  AUD: "A$",
  CHF: "CHF",
  CNY: "¥",
  INR: "₹",
  MXN: "MX$",
  BRL: "R$",
};

export function formatCurrency(amount: DecimalValue, currency: string): string {
  const numAmount = typeof amount === "number" ? amount : Number(amount);
  const symbol = currencySymbols[currency] || currency + " ";
  
  // Format with 2 decimal places and thousands separator
  const formatted = numAmount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  
  return `${symbol}${formatted}`;
}

function formatDate(date: Date): string {
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/** Status as a word with an outline: coral ink for the settled state, the error colour for overdue. */
const statusStyles: Record<string, { label: string; color: string }> = {
  DRAFT: { label: "Draft", color: C.muted },
  SENT: { label: "Sent", color: C.ink2 },
  VIEWED: { label: "Viewed", color: C.ink2 },
  PAID: { label: "Paid", color: C.paid },
  OVERDUE: { label: "Overdue", color: C.error },
  VOID: { label: "Void", color: C.muted },
};

/**
 * PDF Invoice Template Component
 * Generates a professional PDF invoice document using @react-pdf/renderer
 * 
 */
export function InvoicePDF({ invoice, user }: InvoicePDFProps) {
  const statusStyle = statusStyles[invoice.status] || { label: invoice.status, color: C.ink2 };

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header with Logo and Business Info */}
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            {user.logoUrl ? (
              <Image src={user.logoUrl} style={styles.logo} />
            ) : (
              <Text style={styles.businessName}>
                {user.businessName || "Your Business"}
              </Text>
            )}
          </View>
          <View style={styles.businessInfo}>
            {user.logoUrl && user.businessName && (
              <Text style={styles.businessName}>{user.businessName}</Text>
            )}
            {user.businessAddress && (
              <Text style={styles.businessAddress}>
                {user.businessAddress.split("\n").map((line, i) => (
                  <Text key={i}>
                    {line}
                    {"\n"}
                  </Text>
                ))}
              </Text>
            )}
          </View>
        </View>

        {/* Invoice Title and Status */}
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <Text style={styles.invoiceTitle}>Invoice</Text>
          <View style={[styles.statusBadge, { borderColor: statusStyle.color }]}>
            <Text style={{ color: statusStyle.color }}>{statusStyle.label}</Text>
          </View>
        </View>

        {/* Invoice Details and Client Info */}
        <View style={styles.invoiceDetails}>
          <View style={styles.detailsColumn}>
            <Text style={styles.label}>Bill To</Text>
            <Text style={styles.clientName}>{invoice.client.name}</Text>
            {invoice.client.company && (
              <Text style={styles.value}>{invoice.client.company}</Text>
            )}
            {invoice.client.address && (
              <Text style={styles.value}>{invoice.client.address}</Text>
            )}
            {invoice.client.email && (
              <Text style={styles.value}>{invoice.client.email}</Text>
            )}
          </View>
          <View style={styles.detailsColumn}>
            <Text style={styles.label}>Invoice Number</Text>
            <Text style={styles.value}>{invoice.invoiceNumber}</Text>

            <Text style={styles.label}>Issue Date</Text>
            <Text style={styles.value}>{formatDate(invoice.issueDate)}</Text>

            <Text style={styles.label}>Due Date</Text>
            <Text style={styles.value}>{formatDate(invoice.dueDate)}</Text>
          </View>
        </View>

        {/* Line Items Table */}
        <View style={styles.table}>
          {/* Table Header */}
          <View style={styles.tableHeader}>
            <Text style={[styles.headerText, styles.descriptionCol]}>
              Description
            </Text>
            <Text style={[styles.headerText, styles.quantityCol]}>Qty</Text>
            <Text style={[styles.headerText, styles.priceCol]}>Price</Text>
            <Text style={[styles.headerText, styles.amountCol]}>Amount</Text>
          </View>

          {/* Table Rows */}
          {invoice.items.map((item) => (
            <View key={item.id} style={styles.tableRow}>
              <Text style={[styles.cellText, styles.descriptionCol]}>
                {item.description}
              </Text>
              <Text style={[styles.cellText, styles.quantityCol]}>
                {Number(item.quantity)}
              </Text>
              <Text style={[styles.cellText, styles.priceCol]}>
                {formatCurrency(item.price, invoice.currency)}
              </Text>
              <Text style={[styles.cellText, styles.amountCol]}>
                {formatCurrency(item.amount, invoice.currency)}
              </Text>
            </View>
          ))}
        </View>

        {/* Totals Section */}
        <View style={styles.totalsSection}>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Subtotal</Text>
            <Text style={styles.totalValue}>
              {formatCurrency(invoice.totalAmount, invoice.currency)}
            </Text>
          </View>
          <View style={styles.grandTotal}>
            <Text style={styles.grandTotalLabel}>Total</Text>
            <Text style={styles.grandTotalValue}>
              {formatCurrency(invoice.totalAmount, invoice.currency)}
            </Text>
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text>Thank you for your business!</Text>
          {user.businessName && (
            <Text style={{ marginTop: 4 }}>{user.businessName}</Text>
          )}
        </View>
      </Page>
    </Document>
  );
}
