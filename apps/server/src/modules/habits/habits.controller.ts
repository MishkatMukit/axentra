import type { CheckInResult, Habit, Matrix, MatrixQuery, Today } from "@axentra/contracts";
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

const addCheckIn = catchAsync(async (req, res) => {
  sendResponse<CheckInResult>(res, {
    success: true,
    statusCode: httpStatus.CREATED,
    message: "Check-in saved",
    data: await habitsService.addCheckIn(req.user!.id, String(req.params.id), req.body),
  });
});

const removeCheckIn = catchAsync(async (req, res) => {
  sendResponse<CheckInResult>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Check-in removed",
    data: await habitsService.removeCheckIn(req.user!.id, String(req.params.id), String(req.params.checkInId)),
  });
});

const today = catchAsync(async (req, res) => {
  sendResponse<Today>(res, { success: true, statusCode: httpStatus.OK, message: "Today", data: await habitsService.today(req.user!.id) });
});

const matrix = catchAsync(async (req, res) => {
  sendResponse<Matrix>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Habit matrix",
    data: await habitsService.matrix(req.user!.id, req.query as MatrixQuery),
  });
});

export const habitsController = { create, list, update, archive, addCheckIn, removeCheckIn, today, matrix };
