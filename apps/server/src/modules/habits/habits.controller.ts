import type { Habit } from "@axentra/contracts";
import httpStatus from "http-status";
import catchAsync from "../../shared/utils/catchAsync.js";
import sendResponse from "../../shared/utils/sendResponse.js";
import { habitsService } from "./habits.service.js";

const create = catchAsync(async (req, res) => {
  sendResponse<Habit>(res, {
    success: true,
    statusCode: httpStatus.CREATED,
    message: "Habit created",
    data: await habitsService.create(req.user!.id, req.body),
  });
});

const list = catchAsync(async (req, res) => {
  sendResponse<Habit[]>(res, { success: true, statusCode: httpStatus.OK, message: "Habits retrieved", data: await habitsService.list(req.user!.id) });
});

const update = catchAsync(async (req, res) => {
  sendResponse<Habit>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Habit updated",
    data: await habitsService.update(req.user!.id, String(req.params.id), req.body),
  });
});

const archive = catchAsync(async (req, res) => {
  await habitsService.archive(req.user!.id, String(req.params.id));
  res.status(httpStatus.NO_CONTENT).end();
});

export const habitsController = { create, list, update, archive };
