import { Body, Controller, Get, Param, ParseArrayPipe, ParseDatePipe, ParseUUIDPipe, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import {
	ApiBody,
	ApiOkResponse,
	ApiOperation,
	ApiParam,
	ApiQuery,
	ApiTags,
} from '@nestjs/swagger';

import {
	CreateTransactionRequestDto,
	CreateTransactionDescriptionRequestDto,
} from '@/src/sellings/application/dtos/create-transaction-request.dto';
import { TransactionDto } from '@/src/sellings/application/dtos/transaction.dto';
import { CancelTransactionCommand } from '@/src/sellings/application/commands/cancel-transaction.command';
import { RegisterTransactionCommand } from '@/src/sellings/application/commands/register-transaction.command';
import { ListTransactionsQuery } from '@/src/sellings/application/queries/list-transactions.query';
import { RetrieveTransactionsByIdTransactionQuery } from '@/src/sellings/application/queries/retrieve-transactions-by-id-transaction.query';
import { ROUTE_TRANSACTION_OPERATION_TYPE } from '@/src/sellings/core/enums/route-transaction-operation-type.enum';

import { httpFormatter } from '@/src/shared/presentation/http/handlers/http-formatter.handler';
import { httpControllerResponse } from '@/src/shared/presentation/http/interfaces/controller-response.interface';

@ApiTags('Sellings')
@Controller('sellings')
export class SellingsController {
	constructor(
		private readonly registerTransactionCommand: RegisterTransactionCommand,
		private readonly cancelTransactionCommand: CancelTransactionCommand,
		private readonly listTransactionsQuery: ListTransactionsQuery,
		private readonly retrieveTransactionsByIdTransactionQuery: RetrieveTransactionsByIdTransactionQuery,
	) {}

	@ApiOperation({
		summary: 'Create transaction',
		description: `Creates a route transaction and returns a standardized controller response.

The request receives IDs only for relational references.

Known IDs:
Payment method IDs
- credit card: 0706f60e-69ae-462f-946e-450be1f914a6
- debit card: 412ad9d7-b51a-4a25-9f10-ff61b4c8bd27
- cash: 52757755-1471-44c3-b6d5-07f7f83a0f6f
- transfer: b68e6be3-8919-41dd-9d09-6527884e162e

Payment schema IDs
- IMMEDIATE: 0184d0e0-c9b6-4758-b757-dea6adb28bc5
- DEFERRED: a5c8cb96-860c-4f40-bff2-3fb80fde2ef4

Route transaction operation type IDs
- SALES: ${ROUTE_TRANSACTION_OPERATION_TYPE.SALES}
- PRODUCT_DEVOLUTION: ${ROUTE_TRANSACTION_OPERATION_TYPE.PRODUCT_DEVOLUTION}
- PRODUCT_REPOSITION: ${ROUTE_TRANSACTION_OPERATION_TYPE.PRODUCT_REPOSITION}
- COURTESY: ${ROUTE_TRANSACTION_OPERATION_TYPE.COURTESY}

Considerations:
- If id_transaction is not provided, it is going to be created automatically.
- If id_transaction_description is not provided, it is going to be created automatically.
- If created_at from transaction is not provided, it is going to be created automatically.
- If created_at from transaction description is not provided, it is going to be created automatically.

`,
	})
	@ApiBody({ type: CreateTransactionRequestDto })
	@ApiOkResponse({ description: 'Standardized response with operation message.' })
	@Post('/transactions')
	async registerTransaction(@Body() body: CreateTransactionRequestDto): Promise<httpControllerResponse> {
		await this.registerTransactionCommand.execute(
			body.received_amount,
			body.id_work_day,
			body.id_payment_method,
			body.id_payment_schema,
			body.created_by,
			(body.transaction_descriptions ?? []).map((description: CreateTransactionDescriptionRequestDto) => ({
				id_transaction_description: description.id_transaction_description,
				price_at_moment: description.price_at_moment,
				cost_at_moment: description.cost_at_moment,
				quantity: description.quantity,
				created_at: description.created_at,
				id_transaction_operation_type: description.id_transaction_operation_type,
				id_product: description.id_product,
			})),
			body.id_invoice_concept,
			body.latitude,
			body.longitude,
			body.id_client,
			body.id_transaction,
			body.created_at,
			body.id_location,
			body.cfdi,
		);

		const httpResponseFormatter = new httpFormatter();
		return httpResponseFormatter.createResponse('Transaction created successfully.');
	}

	@ApiOperation({
		summary: 'Cancel transaction',
		description: 'Cancels a transaction by id_transaction and returns a standardized controller response.',
	})
	@ApiParam({ name: 'id_transaction', description: 'Transaction identifier', type: String })
	@ApiOkResponse({ description: 'Standardized response with operation message.' })
	@Patch('/transactions/:id_transaction/cancel')
	async cancelTransaction(@Param('id_transaction', ParseUUIDPipe) idTransaction: string): Promise<httpControllerResponse> {
		await this.cancelTransactionCommand.execute(idTransaction);

		const httpResponseFormatter = new httpFormatter();
		return httpResponseFormatter.createResponse('Transaction cancelled successfully.');
	}

	@ApiOperation({
		summary: 'List transactions',
		description: 'Returns a paginated collection of transactions with optional filters.',
	})
	@ApiQuery({ name: 'limit', required: false, type: Number, description: 'Page size (max 1000).' })
	@ApiQuery({ name: 'next_item', required: false, type: String, description: 'Opaque cursor for next page.' })
	@ApiQuery({ name: 'cfdi', required: false, type: String })
	@ApiQuery({ name: 'received_amount', required: false, type: Number })
	@ApiQuery({ name: 'transaction_status', required: false, type: Number, isArray: true, description: 'Searhc transactions with this particular status.'  })
	@ApiQuery({ name: 'fromDate', required: false, type: String, description: 'Initial limit for searchig between dates (use along with toDate query param).'  })
	@ApiQuery({ name: 'toDate', required: false, type: String, description: 'Final limit for searchig between dates (use along fromDate query param).'  })
	@ApiQuery({ name: 'id_location', required: false, type: String, isArray: true })
	@ApiQuery({ name: 'id_client', required: false, type: String, isArray: true })
	@ApiQuery({ name: 'id_work_day', required: false, type: String, isArray: true })
	@ApiQuery({ name: 'id_payment_method', required: false, type: String, isArray: true })
	@ApiQuery({ name: 'id_payment_schema', required: false, type: String, isArray: true })
	@ApiOkResponse({ description: 'Standardized paginated response with transactions collection.', type: [TransactionDto] })
	@Get('/transactions')
	async listTransactions(
		@Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
		@Query('next_item') next_item?: string,
		@Query('cfdi') cfdi?: string,
		@Query('received_amount', new ParseIntPipe({ optional: true })) received_amount?: number,
		@Query('transaction_status', new ParseArrayPipe({ items: Number, separator: ',', optional: true })) transaction_status?: number[],
		@Query('fromDate', new ParseDatePipe({ optional: true })) fromDate?: Date, 
		@Query('toDate', new ParseDatePipe({ optional: true })) toDate?: Date, 
		@Query('id_location', new ParseArrayPipe({ items: String, separator: ',', optional: true })) id_location?: string[],
		@Query('id_client', new ParseArrayPipe({ items: String, separator: ',', optional: true })) id_client?: string[],
		@Query('id_work_day', new ParseArrayPipe({ items: String, separator: ',', optional: true })) id_work_day?: string[],
		@Query('id_payment_method', new ParseArrayPipe({ items: String, separator: ',', optional: true })) id_payment_method?: string[],
		@Query('id_payment_schema', new ParseArrayPipe({ items: String, separator: ',', optional: true })) id_payment_schema?: string[],
	): Promise<httpControllerResponse> {
		let nextId: string | undefined = undefined;
		let nextDate: string | undefined = undefined;

		let limitToUse: number = 1000;
		if (limit) {
			if (limit <= 1000) {
				limitToUse = limit;
			}
		}

		const httpRequestFormatter = new httpFormatter();
		const httpResponseFormatter = new httpFormatter();

		
		if (next_item) {
			const paginationInformation = httpRequestFormatter.decodingNextItemForPagination(next_item);
			nextId = paginationInformation.id;
			if (paginationInformation.created_at) nextDate = paginationInformation.created_at;
		}

		const data: TransactionDto[] = await this.listTransactionsQuery.execute(
			limitToUse + 1,
			cfdi,
			received_amount,
			transaction_status,
			fromDate,
			toDate,
			id_location,
			id_client,
			id_work_day,
			id_payment_method,
			id_payment_schema,
			nextId,
			nextDate,
		);

		return httpResponseFormatter.createResponse(
			'Transactions listed successfully.',
			data,
			limitToUse,
			'id_transaction',
			'created_at',
		);
	}

	@ApiOperation({
		summary: 'Retrieve transactions by IDs',
		description: 'Retrieves specific transaction records from an explicit list of IDs.',
	})
	@ApiBody({
		schema: {
			type: 'object',
			properties: {
				id_transactions: {
					type: 'array',
					items: { type: 'string', format: 'uuid' },
				},
			},
			required: ['id_transactions'],
		},
	})
	@ApiOkResponse({ description: 'Standardized response with retrieved transactions.', type: [TransactionDto] })
	@Post('/transactions/ids')
	async retrieveTransactionsByIdTransaction(
		@Body() body: { id_transactions: string[] },
	): Promise<httpControllerResponse> {
		const data: TransactionDto[] = await this.retrieveTransactionsByIdTransactionQuery.execute(
			body.id_transactions ?? [],
		);

		const httpResponseFormatter = new httpFormatter();
		return httpResponseFormatter.createResponse('Transactions retrieved successfully.', data);
	}
}
