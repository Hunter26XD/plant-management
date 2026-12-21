const { HttpError, wrap } = require('./errors');
const { parseId } = require('./ids');

// route(handler)
// route([':id'], handler, { notFound })
function route(a, b, c) {
  const hasIds = Array.isArray(a);
  const idParams = hasIds ? a : [];
  const handler = hasIds ? b : a;
  const { notFound = 'Không tìm thấy' } = (hasIds ? c : b) || {};

  return wrap(async (req, res) => {
    const ids = {};
    for (const raw of idParams) {
      const name = String(raw).replace(/^:/, '');
      const id = parseId(req.params[name]);
      if (!id) throw new HttpError(404, 'NOT_FOUND', notFound);
      ids[name] = id;
    }
    await handler(req, res, { ids });
  });
}

module.exports = { route };