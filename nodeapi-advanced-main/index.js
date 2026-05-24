const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const app = express();
const PORT  = 3000;
app.use(express.json());
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

class InMemoryItemRepository {
    constructor() {
        this.items = [
            { id: 1, name: 'Item 1', description: 'This is item 1' },
            { id: 2, name: 'Item 2', description: 'This is item 2' },
            { id: 3, name: 'Item 3', description: 'This is item 3' }
        ];
        this.nextId = 4;
    }

    getAll() {
        return this.items;
    }

    getById(id) {
        return this.items.find(i => i.id === id);
    }

    create(data) {
        const newItem = {
            id: this.nextId++,
            name: data.name,
            description: data.description
        };
        this.items.push(newItem);
        return newItem;
    }

    update(id, data) {
        const item = this.getById(id);
        if (item) {
            item.name = data.name;
            item.description = data.description;
            return item;
        }
        return null;
    }

    remove(id) {
        const index = this.items.findIndex(i => i.id === id);
        if (index !== -1) {
            this.items.splice(index, 1);
            return true;
        }
        return false;
    }

    searchByName(query) {
        return this.items.filter(i => i.name.toLowerCase().includes(query.toLowerCase()));
    }

    getSorted(order = 'asc') {
        return [...this.items].sort((a, b) =>
            order === 'desc'
                ? b.name.localeCompare(a.name)
                : a.name.localeCompare(b.name)
        );
    }

    count() {
        return this.items.length;
    }
}

class DatabaseItemRepository{
    //Constructor, ubicación de db e inicialización de conexión
    constructor(dbPath = './items.db'){
        this.db = new sqlite3.Database(dbPath);
        this.initialized = this.init()
   
    }
    //Método para crear la tabla si no existe
    async init(){
        const sql = `CREATE TABLE IF NOT EXISTS items(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT NOT NULL
        )`;
        return new Promise((resolve, reject)=>{
            this.db.run(sql,(err)=>{
                if (err) reject(err);
                else resolve();
            });
     });
    }
    async findAll(){
        await this. initialized;
        return new Promise((resolve, reject)=>{
            this.db.all('SELECT * FROM items', (err, rows)=>{
                if (err)reject(err);
                else resolve(rows);
            });
        });
    }
    async findById(id){
        await this.initialized;
        return new Promise((resolve, reject)=>{
            this.db.get('SELECT * FROM items WHERE id = ?',[id],(err, row)=>{
                if (err) reject(err);
                else resolve(row);
            });
        });
    }


    async create(data){
        await this.initialized;
        return new Promise((resolve, reject)=>{
            this.db.run('INSERT INTO items(name, description) VALUES (?,?)',
                [data.name, data.description], function(err){
                    if (err) reject(err);
                    else resolve({id: this.lastID, ...data});
            });
        });
    }
    async update(data){
        await this.initialized;
        return new Promise((resolve, reject)=>{
            this.db.run('UPDATE items SET name = ?, description = ? WHERE id = ?',
                [data.name, data.description, data.id], function(err){
                if (err) reject(err);
                else resolve({id: data.id, ...data});
                });
        });
    }
    async remove (id){
        await this.initialized;
        return new Promise ((resolve, reject)=>{
            this.db.run('DELETE FROM items WHERE id = ?',[id],function(err){
                if(err) reject(err);
                else resolve(this.changes > 0);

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
    validateItem(data) {
        const errors = [];
        if (!data.name || data.name.trim() === '') errors.push('name is required');
        if (!data.description || data.description.trim() === '') errors.push('description is required');
        return errors;
    }

    // 5. Exportar todos como JSON
    exportAll() {
        return this.repository.getAll();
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

    // 1. Búsqueda por nombre
    search(req, res) {
        try {
            const query = req.query.q || '';
            if (!query) return res.status(400).json({ message: 'Query param "q" is required' });
            res.json(this.service.searchItems(query));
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
    const query = req.query.q || '';
    if (!query) return res.status(400).json({ message: 'Query param "q" is required' });
    res.json(itemRepository.searchByName(query));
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
solidRouter.get('/items/search', itemController.search.bind(itemController));
solidRouter.get('/items/sorted', itemController.sorted.bind(itemController));
solidRouter.get('/items/count', itemController.count.bind(itemController));
solidRouter.get('/items/export', itemController.exportJson.bind(itemController));
solidRouter.get('/items/:id', itemController.getById.bind(itemController));
solidRouter.post('/items', itemController.createValidated.bind(itemController));
solidRouter.put('/items/:id', itemController.update.bind(itemController));
solidRouter.delete('/items/:id', itemController.delete.bind(itemController));

app.use('/solid', solidRouter);

//actualizacion
app.put('/items/:id', (req, res) => {
    const id = parseInt(req.params.id);
    const item = items.find(i => i.id === id);
    if (item) {
        item.name = req.body.name;
        item.description = req.body.description;
        res.json(item);
    } else {
        res.status(404).json({ message: 'Item not found' });
    }
});

//eliminar
app.delete('/items/:id', (req, res) => {
    const id = parseInt(req.params.id);     
    const index = items.findIndex(i => i.id === id);
    if (index !== -1) {
        items.splice(index, 1);
        res.json({ message: 'Item deleted' });
    } else {
        res.status(404).json({ message: 'Item not found' });
    }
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