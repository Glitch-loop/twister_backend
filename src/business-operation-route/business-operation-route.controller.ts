// Libraries
import { 
	Body, 
	Controller, 
	Get, 
	Param, 
	ParseArrayPipe, 
	ParseBoolPipe,
	ParseDatePipe, 
	ParseFloatPipe,
	ParseIntPipe, 
	ParseUUIDPipe, 
	Patch, 
	Post, 
	Query,
} from '@nestjs/common';

import {
	ApiBody,
	ApiOkResponse,
	ApiOperation,
	ApiParam,
	ApiQuery,
	ApiTags,
} from '@nestjs/swagger';

// DTOs
import { StartShiftWorkDayRequestDto } from '@/src/business-operation-route/application/dtos/start-work-day-request.dto';
import { FinishWorkDayRequestDto } from '@/src/business-operation-route/application/dtos/finish-work-day-request.dto';
import { CreateWorkDayNoteRequestDto } from '@/src/business-operation-route/application/dtos/create-work-day-note-request.dto';
import { WorkDayDto } from '@/src/business-operation-route/application/dtos/work-day.dto';
import { WorkDayOperationHistoricDto } from '@/src/business-operation-route/application/dtos/work-day-operation-historic.dto';

// Commands
import { StartWorkDayCommand } from '@/src/business-operation-route/application/commands/start-work-day.command';
import { UpdateWorkDayCommand } from '@/src/business-operation-route/application/commands/finish-work-day.command';
import { CreateWorkDayNoteCommand } from '@/src/business-operation-route/application/commands/create-work-day-note.command';
import { RegisterWorkDayBusinessOperationsCommand } from '@/src/business-operation-route/application/commands/register-work-day-business-operations.command';

// Queries
import { ListWorkDayQuery } from '@/src/business-operation-route/application/queries/list-work-day.query';
import { ListWorkDayOperationsHistoricQuery } from '@/src/business-operation-route/application/queries/list-work-day-operations-historic.query';
import { RetrieveWorkDayByWorkDayIdQuery } from '@/src/business-operation-route/application/queries/retrieve-work-day-by-work-day-id.query';
import { RetrieveWorkDayOperationsHistoricByWorkDayIdQuery } from '@/src/business-operation-route/application/queries/retrieve-work-day-operations-historic-by-work-day-id.query';

// Core
import { DAY_OPERATIONS_ENUM } from '@/src/business-operation-route/core/enums/day-operations.enum';

// Presentation
import { httpControllerResponse } from '@/src/shared/presentation/http/interfaces/controller-response.interface';
import { httpFormatter } from '@/src/shared/presentation/http/handlers/http-formatter.handler';
import { BusinessOperationBroker } from './Providers/BusinessOperationBroker';

@ApiTags('Business Operation Route')
@Controller('business-operation-route')
export class BusinessOperationRouteController {
	constructor(
		private readonly startWorkDayCommand: StartWorkDayCommand,
		private readonly updateWorkDayCommand: UpdateWorkDayCommand,
		private readonly createWorkDayNoteCommand: CreateWorkDayNoteCommand,
		private readonly registerWorkDayBusinessOperationsCommand: RegisterWorkDayBusinessOperationsCommand,
		private readonly listWorkDayQuery: ListWorkDayQuery,
		private readonly listWorkDayOperationsHistoricQuery: ListWorkDayOperationsHistoricQuery,
		private readonly retrieveWorkDayByWorkDayIdQuery: RetrieveWorkDayByWorkDayIdQuery,
		private readonly retrieveWorkDayOperationsHistoricByWorkDayIdQuery: RetrieveWorkDayOperationsHistoricByWorkDayIdQuery,
		private readonly businessOperationBroker: BusinessOperationBroker
	) {}
	@ApiOperation({
		summary: 'Start work day',
		description: `Starts a new work day.

Note:
- If "id_work_day" is not provided the server will assign an uuid automatically.
- If "start_date" is not provided, the work day will be registered with the 
date at moment of the creation.`,
	})
	@ApiOkResponse({ description: 'Standardized response with operation message.' })
	@Post('/work-days')
	async startWorkDay(@Body() body: StartShiftWorkDayRequestDto): Promise<httpControllerResponse> {
		await this.startWorkDayCommand.execute(
			new Date(body.start_date),
			body.start_petty_cash,
			body.id_route_day,
			body.id_user,
			body.id_work_day,
		);

		const httpResponseFormatter = new httpFormatter();
		return httpResponseFormatter.createResponse('Work day started successfully.');
	}

	@ApiOperation({
		summary: 'Finish work day',
		description: 'Finishes a work day and returns a standardized controller response.',
	})
	@ApiParam({ name: 'id_work_day', description: 'Work day identifier', type: String })
	@ApiOkResponse({ description: 'Standardized response with operation message.' })
	@Patch('/work-days/:id_work_day')
	async finishWorkDay(
		@Param('id_work_day', ParseUUIDPipe) id_work_day: string,
		@Body() body: FinishWorkDayRequestDto,
	): Promise<httpControllerResponse> {
		await this.updateWorkDayCommand.execute(
			id_work_day,
			body.finish_date,
			body.final_petty_cash,
		);

		const httpResponseFormatter = new httpFormatter();
		return httpResponseFormatter.createResponse('Work day finished successfully.');
	}

	@ApiOperation({
		summary: 'Create work day note',
		description: 'Creates a note for a work day and returns a standardized controller response.',
	})
	@ApiParam({ name: 'id_work_day', description: 'Work day identifier', type: String })
	@ApiOkResponse({ description: 'Standardized response with operation message.' })
	@Post('/work-days/:id_work_day/notes')
	async createWorkDayNote(
		@Param('id_work_day', ParseUUIDPipe) id_work_day: string,
		@Body() body: CreateWorkDayNoteRequestDto,
	): Promise<httpControllerResponse> {
		await this.createWorkDayNoteCommand.execute(
			id_work_day,
			body.note,
			new Date(body.created_at),
		);

		const httpResponseFormatter = new httpFormatter();
		return httpResponseFormatter.createResponse('Work day note created successfully.');
	}

	@ApiOperation({
		summary: 'Add work day operations',
		description: `Adds operation records to a work day and returns a standardized controller response.
Supported operations:
Related to inventory
- start_shift_inventory: 				${DAY_OPERATIONS_ENUM.start_shift_inventory}
- restock_inventory: 						${DAY_OPERATIONS_ENUM.restock_inventory}
- end_shift_inventory: 					${DAY_OPERATIONS_ENUM.end_shift_inventory}
- product_devolution_inventory: ${DAY_OPERATIONS_ENUM.product_devolution_inventory}
- consult_inventory: 						${DAY_OPERATIONS_ENUM.consult_inventory}
- cancel_inventory_operation:		${DAY_OPERATIONS_ENUM.cancel_inventory_operation}

For this type of day operations, it's required the following fields: 

- id_inventory_operation

Related to route transaction
- product_devolution: 			${DAY_OPERATIONS_ENUM.product_devolution}
- sales: 										${DAY_OPERATIONS_ENUM.sales}
- sample: 									${DAY_OPERATIONS_ENUM.sample}
- product_reposition: 			${DAY_OPERATIONS_ENUM.product_reposition}
- route_transaction: 				${DAY_OPERATIONS_ENUM.route_transaction}
- cancel_route_transaction: ${DAY_OPERATIONS_ENUM.cancel_route_transaction}

For this type of day operations, it's required the following fields: 

- id_route_transaction
- latitude and longitude are required fields, but since it is being tested the mechanism 
for retrieve the location, this two fields are set as optional.

Related to client operations
- prospect_registration: 		${DAY_OPERATIONS_ENUM.prospect_registration}
- new_client_confirmation: 	${DAY_OPERATIONS_ENUM.new_client_confirmation}
- attention_out_of_route: 	${DAY_OPERATIONS_ENUM.attention_out_of_route}
- route_client_attention: 	${DAY_OPERATIONS_ENUM.route_client_attention}
- attend_client_petition: 	${DAY_OPERATIONS_ENUM.attend_client_petition}
- client_visited: 					${DAY_OPERATIONS_ENUM.client_visited}


For this type of day operations, it's required the following fields: 

- id_locaion


Special cases. These are cases that needs all the information described below
and particular information that needs the case

new_client_confirmation

- id_route_transaction

`,
	})
	@ApiBody({
		schema: {
			type: 'object',
			properties: {
				id_work_day: {
					type: 'string',
					format: 'uuid',
				},
				operations: {
					type: 'array',
					items: {
						type: 'object',
						properties: {
							id_operation_type: {
								type: 'string',
								enum: Object.values(DAY_OPERATIONS_ENUM),
							},
							created_at: { type: 'string', format: 'date-time' },
							latitude: { type: 'string', example: '19.45602930548609' },
							longitude: { type: 'string', example: '-99.13450312485135' },
							id_location: { type: 'string', format: 'uuid' },
							id_route_transaction: { type: 'string', format: 'uuid' },
							id_inventory_operation: { type: 'string', format: 'uuid' },
							id_route_day: { type: 'string', format: 'uuid' },
							id_day_operation_dependent: { type: 'string', format: 'uuid' },
							id_work_day_operation: { type: 'string', format: 'uuid' },
						},
						required: ['id_operation_type'],
					},
				},
			},
			required: ['id_work_day', 'operations'],
		},
	})
	@ApiOkResponse({ description: 'Standardized response with operation message.' })
	@Post('/work-days/operations')
	async addWorkDayOperations(
		@Body()
		body: {
			id_work_day: string;
			operations: Array<{
				id_operation_type: DAY_OPERATIONS_ENUM;
				created_at?: string;
				latitude: string;
				longitude: string;
				id_location?: string;
				id_route_transaction?: string;
				id_inventory_operation?: string;
				id_route_day: string;
				id_day_operation_dependent?: string;
				id_work_day_operation?: string;
			}>;
		},
	): Promise<httpControllerResponse> {
		await this.registerWorkDayBusinessOperationsCommand.execute(body.id_work_day, body.operations);

		const httpResponseFormatter = new httpFormatter();
		return httpResponseFormatter.createResponse('Work day operations added successfully.');
	}

	@ApiOperation({
		summary: 'List work days',
		description: `Returns a paginated collection of work days with optional filters.
		
		Considerations:
		- For searching an unfinished day, you have to search records that have finish date and final pretty cash
		set as nulls, but for this endpoint, it was decided to let to search this parameters separately.
		- If you decided to search by null and you have parameters in the endpoint that corresponds 
		(null_finish_date_work_day -> <start_date_work_day_end_range, finish_date_work_day_end_range> 
		and null_final_pretty_cash -> <start_date_work_day_start_range, start_date_work_day_end_range>):
		The endpoint will take the null searching over the params which they correspond.`
	})
	@ApiQuery({ name: 'limit', required: false, type: Number, description: 'Page size (max 1000).' })
	@ApiQuery({ name: 'next_item', required: false, type: String, description: 'Opaque cursor for next page.' })
	@ApiQuery({ name: 'start_date_work_day_start_range', required: false, type: Date })
	@ApiQuery({ name: 'start_date_work_day_end_range', required: false, type: Date })
	@ApiQuery({ name: 'finish_date_work_day_start_range', required: false, type: Date })
	@ApiQuery({ name: 'finish_date_work_day_end_range', required: false, type: Date })
	@ApiQuery({ name: 'final_pretty_cash_start_range', required: false, type: Number })
	@ApiQuery({ name: 'final_pretty_cash_end_range', required: false, type: Number })
	@ApiQuery({ name: 'id_route_day', required: false, type: String, isArray: true, description: 'Items separated by ,' })
	@ApiQuery({ name: 'id_user', required: false, type: String, isArray: true, description: 'Items separated by ,' })
	@ApiQuery({ name: 'id_pay_stub', required: false, type: String, isArray: true, description: 'Items separated by ,' })
	@ApiQuery({ name: 'null_finish_date_work_day', required: false, type: Boolean, description: 'To make a search looking for unfinished days' })
	@ApiQuery({ name: 'null_final_pretty_cash', required: false, type: Boolean, description: 'To make a search looking for unfinished days' })
	@ApiOkResponse({ description: 'Standardized paginated response with work day collection.', type: [WorkDayDto] })
	@Get('/work-days')
	async listWorkDays(
		@Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
		@Query('next_item') next_item?: string,
		@Query('start_date_work_day_start_range', new ParseDatePipe({ optional: true })) start_date_work_day_start_range?: Date,
		@Query('start_date_work_day_end_range', new ParseDatePipe({ optional: true })) start_date_work_day_end_range?: Date,
		@Query('finish_date_work_day_start_range', new ParseDatePipe({ optional: true })) finish_date_work_day_start_range?: Date,
		@Query('finish_date_work_day_end_range', new ParseDatePipe({ optional: true })) finish_date_work_day_end_range?: Date,
		@Query('final_pretty_cash_start_range', new ParseFloatPipe({ optional: true })) final_pretty_cash_start_range?: number,
		@Query('final_pretty_cash_end_range', new ParseFloatPipe({ optional: true })) final_pretty_cash_end_range?: number,
		@Query('id_route_day', new ParseArrayPipe({ items: String, separator: ',', optional: true })) id_route_day?: string[],
		@Query('id_user', new ParseArrayPipe({ items: String, separator: ',', optional: true })) id_user?: string[],
		@Query('id_pay_stub', new ParseArrayPipe({ items: String, separator: ',', optional: true })) id_pay_stub?: string[],
		@Query('null_finish_date_work_day', new ParseBoolPipe({ optional: true })) null_finish_date_work_day?: boolean,
		@Query('null_final_pretty_cash', new ParseBoolPipe({ optional: true })) null_final_pretty_cash?: boolean,
	): Promise<httpControllerResponse> {

		let next_id: string | undefined;
		let next_date: string | undefined;
		const parsedLimit = limit ?? 1000;

		const httpRequestFormatter = new httpFormatter();

		if (next_item) {
			const paginationInformation = httpRequestFormatter.decodingNextItemForPagination(next_item);
			next_id = paginationInformation.id;
			if (paginationInformation.created_at) next_date = paginationInformation.created_at;
		}

		const data: WorkDayDto[] = await this.listWorkDayQuery.execute(
			limit,
			start_date_work_day_start_range,
			start_date_work_day_end_range,
			finish_date_work_day_start_range,
			finish_date_work_day_end_range,
			final_pretty_cash_start_range,
			final_pretty_cash_end_range,
			id_route_day,
			id_user,
			id_pay_stub,
			null_finish_date_work_day,
			null_final_pretty_cash,
			next_date,
			next_id,
		);

		const httpResponseFormatter = new httpFormatter();
		return httpResponseFormatter.createResponse(
			'Work days listed successfully.',
			data,
			parsedLimit,
			'id_work_day',
			'start_date',
		);
	}

	@ApiOperation({
		summary: 'List work day operations historic',
		description: 'Returns a paginated collection of work day operation historic with optional filters.',
	})
	@ApiQuery({ name: 'limit', required: false, type: Number, description: 'Page size (max 1000).' })
	@ApiQuery({ name: 'next_item', required: false, type: String, description: 'Opaque cursor for next page.' })
	@ApiQuery({ name: 'start_date_created_at', required: false, type: Date })
	@ApiQuery({ name: 'end_date_created_at', required: false, type: Date })
	@ApiQuery({ name: 'id_location', required: false, type: String, isArray: true })
	@ApiQuery({ name: 'id_route_transaction', required: false, type: String, isArray: true })
	@ApiQuery({ name: 'id_route_day', required: false, type: String, isArray: true })
	@ApiQuery({ name: 'operation_type', required: false, enum: DAY_OPERATIONS_ENUM, isArray: true })
	@ApiQuery({ name: 'id_work_day', required: false, type: String, isArray: true })
	@ApiOkResponse({ description: 'Standardized paginated response with work day operation historic collection.', type: [WorkDayOperationHistoricDto] })
	@Get('/work-days/operations')
	async listWorkDayOperationsHistoric(
		@Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
		@Query('next_item') next_item?: string,
		@Query('start_date_created_at', new ParseDatePipe({ optional: true })) start_date_created_at?: Date,
		@Query('end_date_created_at', new ParseDatePipe({ optional: true })) end_date_created_at?: Date,
		@Query('id_location', new ParseArrayPipe({ items: String, separator: ',', optional: true })) id_location?: string[],
		@Query('id_route_transaction', new ParseArrayPipe({ items: String, separator: ',', optional: true })) id_route_transaction?: string[],
		@Query('id_route_day', new ParseArrayPipe({ items: String, separator: ',', optional: true })) id_route_day?: string[],
		@Query('operation_type', new ParseArrayPipe({ items: String, separator: ',', optional: true })) operation_type?: string[],
		@Query('id_work_day', new ParseArrayPipe({ items: String, separator: ',', optional: true })) id_work_day?: string[],
	): Promise<httpControllerResponse> {

		let next_id: string | undefined;
		let next_date: string | undefined;
		let parsedLimit: number | undefined;
		const httpRequestFormatter = new httpFormatter();

		if (next_item) {
			const paginationInformation = httpRequestFormatter.decodingNextItemForPagination(next_item);
			next_id = paginationInformation.id;
			if (paginationInformation.created_at) next_date = paginationInformation.created_at;
		}

		const data: WorkDayOperationHistoricDto[] = await this.listWorkDayOperationsHistoricQuery.execute(
			limit,
			start_date_created_at,
			end_date_created_at,
			id_location,
			id_route_transaction,
			id_route_day,
			operation_type as DAY_OPERATIONS_ENUM[],
			id_work_day,
			next_date,
			next_id,
		);

		const httpResponseFormatter = new httpFormatter();
		return httpResponseFormatter.createResponse(
			'Work day operations historic listed successfully.',
			data,
			parsedLimit,
			'id_work_day_operation',
			'created_at',
		);
	}

	@ApiOperation({
		summary: 'Retrieve work days by IDs',
		description: 'Retrieves specific work day records from an explicit list of IDs.',
	})
	@ApiBody({
		schema: {
			type: 'object',
			properties: {
				id_work_days: {
					type: 'string',
					example: '5e8e8ad0-8a84-4326-95d5-84f4f2c13711,2d291bb8-2fe8-4e82-93d8-11cf80e302f8',
					description: 'Comma-separated work day IDs.',
				},
			},
			required: ['id_work_days'],
		},
	})
	@ApiOkResponse({ description: 'Standardized response with retrieved work days.', type: [WorkDayDto] })
	@Post('/work-days/ids')
	async retrieveWorkDayByWorkDayId(
		@Body() body: { id_work_days: string[] },
	): Promise<httpControllerResponse> {

		const data: WorkDayDto[] = await this.retrieveWorkDayByWorkDayIdQuery.execute(body.id_work_days);

		const httpResponseFormatter = new httpFormatter();
		return httpResponseFormatter.createResponse('Work days retrieved successfully.', data);
	}

	@ApiOperation({
		summary: 'Retrieve work day operations historic by work day IDs',
		description: 'Retrieves specific work day operation historic records using work day identifiers.',
	})
	@ApiBody({
		schema: {
			type: 'object',
			properties: {
				id_work_days: {
					type: 'string',
					example: '5e8e8ad0-8a84-4326-95d5-84f4f2c13711,2d291bb8-2fe8-4e82-93d8-11cf80e302f8',
					description: 'Comma-separated work day IDs.',
				},
			},
			required: ['id_work_days'],
		},
	})
	@ApiOkResponse({
		description: 'Standardized response with retrieved work day operation historic records.',
		type: [WorkDayOperationHistoricDto],
	})
	@Post('/work-days/operations/ids')
	async retrieveWorkDayOperationsHistoricByWorkDayId(
		@Body() body: { id_work_days: string },
	): Promise<httpControllerResponse> {
		const idWorkDays = (body.id_work_days ?? '')
			.split(',')
			.map((item) => item.trim())
			.filter((item) => item.length > 0);

		const data: WorkDayOperationHistoricDto[] =
			await this.retrieveWorkDayOperationsHistoricByWorkDayIdQuery.execute(idWorkDays);

		const httpResponseFormatter = new httpFormatter();
		return httpResponseFormatter.createResponse('Work day operations historic retrieved successfully.', data);
	}
}
