const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const app = express();
const PORT  = 3000;
app.use(express.json());
app.use(express.static(require('path').join(__dirname, 'public'))); // sirve search.html en http://localhost:3000/search.html
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

class InMemoryItemRepository {
    constructor() {
        // ANTES: 
        // this.items = [
        //     { id: 1, name: 'Item 1', description: 'This is item 1' },
        //     { id: 2, name: 'Item 2', description: 'This is item 2' },
        //     { id: 3, name: 'Item 3', description: 'This is item 3' }
        // ];
        // this.nextId = 4;

        // AHORA: 
        this.items = [
            { id: 1,  name: 'Laptop Pro',         description: 'High-end laptop',            category: 'electronics', status: 'active',   createdAt: '2026-01-15' },
            { id: 2,  name: 'Office Chair',        description: 'Ergonomic chair',             category: 'furniture',   status: 'active',   createdAt: '2026-02-20' },
            { id: 3,  name: 'USB Hub',             description: 'USB-C 7-port hub',            category: 'electronics', status: 'inactive', createdAt: '2026-03-10' },
            { id: 4,  name: 'Standing Desk',       description: 'Adjustable desk',             category: 'furniture',   status: 'active',   createdAt: '2026-04-05' },
            { id: 5,  name: 'Webcam HD',           description: '1080p webcam',                category: 'electronics', status: 'active',   createdAt: '2026-05-18' },
            { id: 6,  name: 'Mechanical Keyboard', description: 'RGB mechanical keyboard',     category: 'electronics', status: 'active',   createdAt: '2026-06-01' },
            { id: 7,  name: 'Bookshelf',           description: 'Wooden bookshelf',            category: 'furniture',   status: 'inactive', createdAt: '2026-06-15' },
            { id: 8,  name: 'Monitor 4K',          description: '27 inch 4K display',          category: 'electronics', status: 'active',   createdAt: '2026-07-10' },
            { id: 9,  name: 'Desk Lamp',           description: 'LED adjustable lamp',         category: 'furniture',   status: 'active',   createdAt: '2026-08-05' },
            { id: 10, name: 'Mouse Pad XL',        description: 'Extra large mouse pad',       category: 'accessories', status: 'active',   createdAt: '2026-09-12' },
            { id: 11, name: 'Headphones',          description: 'Noise cancelling headphones', category: 'electronics', status: 'inactive', createdAt: '2026-10-01' },
            { id: 12, name: 'Cable Organizer',     description: 'Desk cable management',       category: 'accessories', status: 'active',   createdAt: '2026-11-20' },
        ];
        this.nextId = 13;
    }

    getAll() { return this.items; }

    getById(id) { return this.items.find(i => i.id === id); }

    create(data) {
        // ANTES: 
        // const newItem = {
        //     id: this.nextId++,
        //     name: data.name,
        //     description: data.description
        // };

        // AHORA: incluye category, status y createdAt con valores por defecto
        const newItem = {
            id: this.nextId++,
            name: data.name,
            description: data.description,
            // Si no se envían, se usan valores por defecto
            category:  data.category  || 'general',
            status:    data.status    || 'active',
            createdAt: data.createdAt || new Date().toISOString().split('T')[0]
        };
        this.items.push(newItem);
        return newItem;
    }

    update(id, data) {
        // ANTES: 
        // const item = this.getById(id);
        // if (item) {
        //     item.name = data.name;
        //     item.description = data.description;
        //     return item;
        // }
        // return null;

        // AHORA: 
        const item = this.getById(id);
        if (item) {
            item.name        = data.name        ?? item.name;
            item.description = data.description ?? item.description;
            item.category    = data.category    ?? item.category;
            item.status      = data.status      ?? item.status;
            return item;
        }
        return null;
    }

    remove(id) {
        const index = this.items.findIndex(i => i.id === id);
        if (index !== -1) { this.items.splice(index, 1); return true; }
        return false;
    }

    // Búsqueda dinámica con filtros múltiples + paginación
    // ANTES: 
    // searchByName(query) {
    //     return this.items.filter(i => i.name.toLowerCase().includes(query.toLowerCase()));
    // }
    //
    // AHORA: acepta sortBy y sortDir además de los filtros y paginación
    // filters: { name, description, category, status, createdAt, page, limit, sortBy, sortDir }
    search(filters = {}) {
        const { name, description, category, status, createdAt, page = 1, limit = 10, sortBy = 'id', sortDir = 'asc' } = filters;

        let results = this.items.filter(item => {
            if (name        && !item.name.toLowerCase().includes(name.toLowerCase()))               return false;
            if (description && !item.description.toLowerCase().includes(description.toLowerCase())) return false;
            if (category    && !item.category.toLowerCase().includes(category.toLowerCase()))       return false;
            if (status      && item.status !== status)                                              return false;
            if (createdAt   && item.createdAt !== createdAt)                                        return false;
            return true;
        });

        // Ordenamiento dinámico: whitelist de campos para evitar accesos inválidos
        const allowedSortFields = ['id', 'name', 'category', 'status', 'createdAt'];
        const field = allowedSortFields.includes(sortBy) ? sortBy : 'id';
        const dir   = sortDir === 'desc' ? -1 : 1;

        results = results.sort((a, b) => {
            const valA = String(a[field]).toLowerCase();
            const valB = String(b[field]).toLowerCase();
            if (valA < valB) return -1 * dir;
            if (valA > valB) return  1 * dir;
            return 0;
        });

        const total    = results.length;
        const pageNum  = Math.max(1, parseInt(page));
        const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
        const start    = (pageNum - 1) * limitNum;
        const data     = results.slice(start, start + limitNum);

        return { data, total, page: pageNum, limit: limitNum, pages: Math.ceil(total / limitNum), sortBy: field, sortDir: sortDir === 'desc' ? 'desc' : 'asc' };
    }

    // Mantiene el método simple para compatibilidad con rutas anteriores
    searchByName(query) {
        return this.items.filter(i => i.name.toLowerCase().includes(query.toLowerCase()));
    }

    getSorted(order = 'asc') {
        return [...this.items].sort((a, b) =>
            order === 'desc' ? b.name.localeCompare(a.name) : a.name.localeCompare(b.name)
        );
    }

    count() { return this.items.length; }
}

class DatabaseItemRepository {
    constructor(dbPath = './items.db') {
        this.db = new sqlite3.Database(dbPath);
        this.initialized = this.init();
    }

    async init() {
        // Schema extendido con category, status y createdAt
        const sql = `CREATE TABLE IF NOT EXISTS items(
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            name        TEXT    NOT NULL,
            description TEXT    NOT NULL,
            category    TEXT    NOT NULL DEFAULT 'general',
            status      TEXT    NOT NULL DEFAULT 'active',
            createdAt   TEXT    NOT NULL DEFAULT (date('now'))
        )`;
        return new Promise((resolve, reject) => {
            this.db.run(sql, (err) => { if (err) reject(err); else resolve(); });
        });
    }

    async findAll() {
        await this.initialized;
        return new Promise((resolve, reject) => {
            this.db.all('SELECT * FROM items', (err, rows) => { if (err) reject(err); else resolve(rows); });
        });
    }

    async findById(id) {
        await this.initialized;
        return new Promise((resolve, reject) => {
            this.db.get('SELECT * FROM items WHERE id = ?', [id], (err, row) => { if (err) reject(err); else resolve(row); });
        });
    }

    async create(data) {
        await this.initialized;
        return new Promise((resolve, reject) => {
            this.db.run(
                'INSERT INTO items(name, description, category, status, createdAt) VALUES (?,?,?,?,?)',
                [data.name, data.description, data.category || 'general', data.status || 'active', data.createdAt || new Date().toISOString().split('T')[0]],
                function (err) { if (err) reject(err); else resolve({ id: this.lastID, ...data }); }
            );
        });
    }

    async update(id, data) {
        await this.initialized;
        return new Promise((resolve, reject) => {
            this.db.run(
                'UPDATE items SET name=?, description=?, category=?, status=? WHERE id=?',
                [data.name, data.description, data.category, data.status, id],
                function (err) { if (err) reject(err); else resolve({ id, ...data }); }
            );
        });
    }

    async remove(id) {
        await this.initialized;
        return new Promise((resolve, reject) => {
            this.db.run('DELETE FROM items WHERE id = ?', [id], function (err) {
                if (err) reject(err); else resolve(this.changes > 0);
            });
        });
    }

    // Búsqueda dinámica con LIKE para cada filtro presente
    // Solo se agrega una cláusula WHERE si el filtro viene en la request
    // AHORA: también acepta sortBy y sortDir para ORDER BY dinámico en SQL
    async search(filters = {}) {
        await this.initialized;
        const { name, description, category, status, createdAt, page = 1, limit = 10, sortBy = 'id', sortDir = 'asc' } = filters;

        const conditions = [];
        const params     = [];

        if (name)        { conditions.push('name LIKE ?');        params.push(`%${name}%`); }
        if (description) { conditions.push('description LIKE ?'); params.push(`%${description}%`); }
        if (category)    { conditions.push('category LIKE ?');    params.push(`%${category}%`); }
        if (status)      { conditions.push('status = ?');         params.push(status); }
        if (createdAt)   { conditions.push('createdAt = ?');      params.push(createdAt); }

        const where    = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        const pageNum  = Math.max(1, parseInt(page));
        const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
        const offset   = (pageNum - 1) * limitNum;

        // Whitelist de columnas para ORDER BY — nunca interpolar input del usuario directo en SQL
        const allowedSortFields = ['id', 'name', 'category', 'status', 'createdAt'];
        const field    = allowedSortFields.includes(sortBy) ? sortBy : 'id';
        const dir      = sortDir === 'desc' ? 'DESC' : 'ASC';
        const orderBy  = `ORDER BY ${field} ${dir}`;

        const countSql = `SELECT COUNT(*) as total FROM items ${where}`;
        const dataSql  = `SELECT * FROM items ${where} ${orderBy} LIMIT ? OFFSET ?`;

        return new Promise((resolve, reject) => {
            this.db.get(countSql, params, (err, countRow) => {
                if (err) return reject(err);
                const total = countRow.total;
                this.db.all(dataSql, [...params, limitNum, offset], (err2, rows) => {
                    if (err2) return reject(err2);
                    resolve({ data: rows, total, page: pageNum, limit: limitNum, pages: Math.ceil(total / limitNum), sortBy: field, sortDir: dir.toLowerCase() });
                });
            });
        });
    }
}

class ItemService {
    constructor(repository) {
        this.repository = repository;
    }

    getAllItems() {
        return this.repository.getAll();
    }

    getItemById(id) {
        return this.repository.getById(id);
    }

    createItem(data) {
        return this.repository.create(data);
    }

    updateItem(id, data) {
        return this.repository.update(id, data);
    }

    deleteItem(id) {
        return this.repository.remove(id);
    }

    // 1. Búsqueda por nombre
    searchItems(query) {
        return this.repository.searchByName(query);
    }

    // 2. Ordenar
    getSortedItems(order) {
        return this.repository.getSorted(order);
    }

    // 3. Contar
    countItems() {
        return this.repository.count();
    }

    // 4. Validar datos
    // ANTES: 
    // validateItem(data) {
    //     const errors = [];
    //     if (!data.name || data.name.trim() === '') errors.push('name is required');
    //     if (!data.description || data.description.trim() === '') errors.push('description is required');
    //     return errors;
    // }
    //
    // AHORA: 
    validateItem(data) {
        const errors = [];
        if (!data.name        || data.name.trim() === '')        errors.push('name is required');
        if (!data.description || data.description.trim() === '') errors.push('description is required');
        const validStatuses = ['active', 'inactive'];
        if (data.status && !validStatuses.includes(data.status)) errors.push(`status must be one of: ${validStatuses.join(', ')}`);
        return errors;
    }

    // 5. Exportar todos como JSON
    exportAll() { return this.repository.getAll(); }

    // 6. Búsqueda avanzada con filtros múltiples y paginación
    // Delega al repositorio que sabe si es en memoria o SQLite
    searchWithFilters(filters) {
        return this.repository.search(filters);
    }
}

//Controller
class ItemController {
    constructor(service) {
        this.service = service;
    }

    getAll(req, res) {
        try {
            const items = this.service.getAllItems();
            res.json(items);
        } catch (error) {
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    getById(req, res) {
        try {   
            const id = parseInt(req.params.id);
            const item = this.service.getItemById(id);
            if (item) {
                res.json(item);
            } else {
                res.status(404).json({ message: 'Item not found' });
            }
        } catch (error) {
            res.status(500).json({ message: 'Internal server error' });
        }
    }   

    create(req, res) {
        try {
            const newItem = this.service.createItem(req.body);
            res.status(201).json(newItem);
        } catch (error) {
            res.status(500).json({ message: 'Internal server error' });
        }
    }   
    update(req, res) {
        try {
            const id = parseInt(req.params.id);
            const updatedItem = this.service.updateItem(id, req.body);
            if (updatedItem) {
                res.json(updatedItem);
            } else {
                res.status(404).json({ message: 'Item not found' });
            }
        } catch (error) {
            res.status(500).json({ message: 'Internal server error' });
        }
    }   
    delete(req, res) {
        try {
            const id = parseInt(req.params.id);
            const success = this.service.deleteItem(id);
            if (success) {
                res.json({ message: 'Item deleted' });
            } else {
                res.status(404).json({ message: 'Item not found' });
            }
        } catch (error) {
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    // Búsqueda avanzada con filtros múltiples
    // ANTES: 
    // search(req, res) {
    //     const query = req.query.q || '';
    //     if (!query) return res.status(400).json({ message: 'Query param "q" is required' });
    //     res.json(this.service.searchItems(query));
    // }
    //
    // AHORA: 
    // Si no viene ningún filtro, devuelve todos los items paginados (nunca 404)
    async advancedSearch(req, res) {
        try {
            const { name, description, category, status, createdAt, page, limit, sortBy, sortDir } = req.query;
            const filters = { name, description, category, status, createdAt, page, limit, sortBy, sortDir };
            Object.keys(filters).forEach(k => filters[k] === undefined && delete filters[k]);
            const result = await Promise.resolve(this.service.searchWithFilters(filters));
            res.json(result);
        } catch (error) {
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    // 2. Ordenar
    sorted(req, res) {
        try {
            const order = req.query.order === 'desc' ? 'desc' : 'asc';
            res.json(this.service.getSortedItems(order));
        } catch (error) {
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    // 3. Contar
    count(req, res) {
        try {
            res.json({ total: this.service.countItems() });
        } catch (error) {
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    // 4. Create con validación
    createValidated(req, res) {
        try {
            const errors = this.service.validateItem(req.body);
            if (errors.length > 0) return res.status(400).json({ errors });
            const newItem = this.service.createItem(req.body);
            res.status(201).json(newItem);
        } catch (error) {
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    // 5. Exportar JSON
    exportJson(req, res) {
        try {
            const data = this.service.exportAll();
            res.setHeader('Content-Disposition', 'attachment; filename="items.json"');
            res.setHeader('Content-Type', 'application/json');
            res.json(data);
        } catch (error) {
            res.status(500).json({ message: 'Internal server error' });
        }
    }
}

//get all items
app.get('/items', (req, res) => {
    res.json(itemRepository.getAll());
});
app.get('/items/search', (req, res) => {
    // ANTES: 
    // const query = req.query.q || '';
    // if (!query) return res.status(400).json({ message: 'Query param "q" is required' });
    // res.json(itemRepository.searchByName(query));
    //
    // AHORA: acepta filtros múltiples opcionales
    const { name, description, category, status, createdAt, page, limit } = req.query;
    const filters = { name, description, category, status, createdAt, page, limit };
    Object.keys(filters).forEach(k => filters[k] === undefined && delete filters[k]);
    res.json(itemRepository.search(filters));
});

// 2. Ordenar
app.get('/items/sorted', (req, res) => {
    const order = req.query.order === 'desc' ? 'desc' : 'asc';
    res.json(itemRepository.getSorted(order));
});

// 3. Contar
app.get('/items/count', (req, res) => {
    res.json({ total: itemRepository.count() });
});

// 5. Exportar JSON
app.get('/items/export', (req, res) => {
    res.setHeader('Content-Disposition', 'attachment; filename="items.json"');
    res.setHeader('Content-Type', 'application/json');
    res.json(itemRepository.getAll());
});

//get item by id
app.get('/items/:id', (req, res) => {
    const item = itemRepository.getById(parseInt(req.params.id));
    item ? res.json(item) : res.status(404).json({ message: 'Item not found' });
});

// creacion con validación
app.post('/items', (req, res) => {
    const errors = itemService.validateItem(req.body);
    if (errors.length > 0) return res.status(400).json({ errors });
    res.status(201).json(itemRepository.create(req.body));
});

const itemRepository = new InMemoryItemRepository();
const itemService = new ItemService(itemRepository);
const itemController = new ItemController(itemService);
const solidRouter = express.Router();

solidRouter.get('/items', itemController.getAll.bind(itemController));
solidRouter.get('/items/search', itemController.advancedSearch.bind(itemController));
solidRouter.get('/items/sorted', itemController.sorted.bind(itemController));
solidRouter.get('/items/count', itemController.count.bind(itemController));
solidRouter.get('/items/export', itemController.exportJson.bind(itemController));
solidRouter.get('/items/:id', itemController.getById.bind(itemController));
solidRouter.post('/items', itemController.createValidated.bind(itemController));
solidRouter.put('/items/:id', itemController.update.bind(itemController));
solidRouter.delete('/items/:id', itemController.delete.bind(itemController));

app.use('/solid', solidRouter);

//actualizacion
// ANTES: 
// app.put('/items/:id', (req, res) => {
//     const id = parseInt(req.params.id);
//     const item = items.find(i => i.id === id);
//     if (item) {
//         item.name = req.body.name;
//         item.description = req.body.description;
//         res.json(item);
//     } else {
//         res.status(404).json({ message: 'Item not found' });
//     }
// });
//
// AHORA: usa itemRepository 
app.put('/items/:id', (req, res) => {
    const updated = itemRepository.update(parseInt(req.params.id), req.body);
    updated ? res.json(updated) : res.status(404).json({ message: 'Item not found' });
});

//eliminar
// ANTES: 
// app.delete('/items/:id', (req, res) => {
//     const id = parseInt(req.params.id);
//     const index = items.findIndex(i => i.id === id);
//     if (index !== -1) {
//         items.splice(index, 1);
//         res.json({ message: 'Item deleted' });
//     } else {
//         res.status(404).json({ message: 'Item not found' });
//     }
// });
//
// AHORA: usa itemRepository 
app.delete('/items/:id', (req, res) => {
    const ok = itemRepository.remove(parseInt(req.params.id));
    ok ? res.json({ message: 'Item deleted' }) : res.status(404).json({ message: 'Item not found' });
});

class ExternalDataService {
    constructor(itemRepository) {
        this.itemRepository = itemRepository;
    }

    // obtiene la data del api externa y guarda en el repositorio
    async fetchAndSaveData(apiUrl, transformer = null) {
        try {
            console.log(`Fetching data from ${apiUrl}...`);
            const response = await fetch(apiUrl);//valido la url y botengo data del Api
            if(!response.ok){
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            let data = await response.json();
            console.log(`Data fetched successfully:`, data);
            const itemArray = Array.isArray(data)? data: [data];//normalizo la data a un array
            let saveCount = 0;
            const results = [];
            for(const itemData of itemArray){
                //transformo la data usando el transformer proporcionado o el default
                const transformedItem = transformer ? transformer(itemData): this.defaultTransformer(itemData);
                const savedItem = await this.itemRepository.create(transformedItem);
                //guardo el item transformado en el repositorio y lo agrego a los resultados
                results.push(savedItem);
                saveCount++;
            }
            console.log(`Saved ${saveCount} items to the repositoy.`);
            return results;
        } catch (error) {
            console.error(`Error fetching data:`, error);
        }
    }
    defaultTransformer(data){
        return{
            name: data.name || 'Unnamed Item',
            description: data.description || 'No description'
        };
    }
    async clearDatabase(){
        try{
        console.log(`Clearing database...`);
        const allItems = await this.itemRepository.findAll();
        let deleteCount = 0;
        for(const item of allItems){
            await this.itemRepository.remove(item.id);
            deleteCount++;
        }
        return {
            success: true,
            message: `Cleared ${deleteCount} items from the database.`,
            count: deleteCount
        };
        console.log(`Cleared ${deleteCount} items from the database.`);
        }catch(error){
            console.error('Error clearing database:', error);
        };
    }
}