// Wrapper dùng chung cho các route bất đồng bộ và tham số ID trên URL.
// Hỗ trợ cả hai cách gọi:
//   route(handler)
//   route([':id'], handler, { notFound: 'Không tìm thấy dữ liệu' })
const { HttpError, wrap } = require('./errors');
const { parseId } = require('./ids');

function route(idParamsOrHandler, maybeHandler, options = {}) {
  const hasIds = Array.isArray(idParamsOrHandler);
  const idParams = hasIds ? idParamsOrHandler : [];
  const handler = hasIds ? maybeHandler : idParamsOrHandler;

  if (typeof handler !== 'function') {
    throw new TypeError('route cần một handler function');
  }

  return wrap(async (req, res, next) => {
    const ids = {};

    for (const rawParam of idParams) {
      const name = String(rawParam).replace(/^:/, '');
      const id = parseId(req.params?.[name]);

      if (id === null) {
        throw new HttpError(404, 'NOT_FOUND', options.notFound || 'Không tìm thấy dữ liệu');
      }

      ids[name] = id;
    }

    return handler(req, res, { ids }, next);
  });
}

module.exports = { route };
