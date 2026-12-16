const notFound = (req, res, next) => {
    const error = new Error("Not found");
    res.status(404);
    next(error);
};

const errorHandler = (err, req, res, next) => {
    let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
    let message = err.message;
    if (err.type === "entity.parse.failed" || err.type === "entity.too.large") {
        statusCode = err.type === "entity.too.large" ? 413 : 400;
        message = "Invalid request body.";
    } else if (err.statusCode === 409 && statusCode === 500) {
        statusCode = 409;
        message = "This record changed. Refresh and try again.";
    }

    // If Mongoose not found error, set to 404 and change message
    if (err.name === 'CastError' && err.kind === 'ObjectId') {
        statusCode = 404;
        message = 'Resource not found';
    }

    if (statusCode >= 500 && process.env.NODE_ENV === "production") message = "Unable to complete this request.";
    res.status(statusCode).json({
        message,
        stack: process.env.NODE_ENV === 'production' ? null : err.stack,
    });
};

export { notFound, errorHandler };
