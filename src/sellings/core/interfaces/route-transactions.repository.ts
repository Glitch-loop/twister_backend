import { PaymentMethodObjectValue } from "@/src/sellings/core/value-objects/payment-method.object-value";
import { PaymentSchemaObjectValue } from "@/src/sellings/core/value-objects/payment-schema.object-value";
import { TaxEntity } from "@/src/sellings/core/entities/tax.entity";
import { TaxInTransactionObjectValue } from "@/src/sellings/core/value-objects/tax-in-transaction.object-value";
import { TransactionDescriptionObjectValue } from "@/src/sellings/core/value-objects/transaction-description.object-value";
import { TransactionEntity } from "@/src/sellings/core/entities/transaction.entity";

export abstract class RouteTransactionRepository {
  abstract createTransaction(transaction: TransactionEntity): Promise<void>
  abstract updateTransaction(transaction: TransactionEntity): Promise<void>
  abstract cancelTransaction(idTransaction: string): Promise<void>
  abstract listPaymentMethods(): Promise<PaymentMethodObjectValue[]>
  abstract listPaymentSchema(): Promise<PaymentSchemaObjectValue[]>
  abstract listTaxes(taxName?: string): Promise<TaxEntity[]>
  abstract retrieveTaxesInTransactionByIdTransaction(idTransaction: string): Promise<TaxInTransactionObjectValue[]>
  abstract retrieveRouteTransactionDescriptionByIdTransaction(idTransaction: string): Promise<TransactionDescriptionObjectValue[]>
  abstract retrieveTransactionsByIdTransaction(idTransaction: string[]): Promise<TransactionEntity[]>
  abstract listTransactions(
    limit?: number,
    nextCreatedAt?: string, // Id transaction
    nextId?: string, // Id transaction
    cfdi?: string,
    received_amount?: number,
    transaction_status?: number[],
    fromDate?: Date,
		toDate?: Date,
    id_location?: string[],
    id_client?: string[],
    id_work_day?: string[],
    id_payment_method?: string[],
    id_payment_schema?: string[],
  ): Promise<TransactionEntity[]>
}