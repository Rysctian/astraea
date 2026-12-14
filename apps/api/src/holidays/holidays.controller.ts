import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  type CreateHolidayDto,
  createHolidaySchema,
  type HolidayListResponse,
  type HolidayRecord,
  holidayIdParamSchema,
  type ListHolidaysQuery,
  type LoadHolidayPresetDto,
  type LoadHolidayPresetResult,
  listHolidaysQuerySchema,
  loadHolidayPresetSchema,
  type UpdateHolidayDto,
  updateHolidaySchema,
} from "@starter/shared";
import { type AuthenticatedFastifyRequest, SessionAuthGuard } from "../auth/auth.guard.js";
import { HolidaysService } from "./holidays.service.js";

@ApiTags("holidays")
@Controller("holidays")
@UseGuards(SessionAuthGuard)
export class HolidaysController {
  constructor(@Inject(HolidaysService) private readonly holidaysService: HolidaysService) {}

  @Get()
  @ApiOperation({ summary: "List holidays and work suspensions with calendar date-range overlap" })
  list(
    @Query({ schema: listHolidaysQuerySchema }) query: ListHolidaysQuery,
  ): Promise<HolidayListResponse> {
    return this.holidaysService.list(query);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get a single holiday record by ID" })
  getById(@Param({ schema: holidayIdParamSchema }) params: { id: number }): Promise<HolidayRecord> {
    return this.holidaysService.getById(params.id);
  }

  @Post()
  @ApiOperation({ summary: "Tag a new holiday or work suspension on the calendar" })
  create(
    @Body({ schema: createHolidaySchema }) body: CreateHolidayDto,
    @Req() request: AuthenticatedFastifyRequest,
  ): Promise<HolidayRecord> {
    return this.holidaysService.create(body, request.authUser);
  }

  @Post("presets/ph")
  @ApiOperation({ summary: "Idempotently load standard Philippine holidays for a target year" })
  loadPresets(
    @Body({ schema: loadHolidayPresetSchema }) body: LoadHolidayPresetDto,
    @Req() request: AuthenticatedFastifyRequest,
  ): Promise<LoadHolidayPresetResult> {
    return this.holidaysService.loadPhilippinePresets(body.year, request.authUser);
  }

  @Patch(":id")
  @ApiOperation({ summary: "Update an existing holiday or work suspension tag" })
  update(
    @Param({ schema: holidayIdParamSchema }) params: { id: number },
    @Body({ schema: updateHolidaySchema }) body: UpdateHolidayDto,
  ): Promise<HolidayRecord> {
    return this.holidaysService.update(params.id, body);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete a holiday tag" })
  remove(@Param({ schema: holidayIdParamSchema }) params: { id: number }): Promise<void> {
    return this.holidaysService.remove(params.id);
  }
}
