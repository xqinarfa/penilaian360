-- Migration 000006: Create reference tables for Satuan Kerja & Unit Kerja (Instansi) from SIK

CREATE TABLE IF NOT EXISTS ref_satuan_kerja (
    id VARCHAR(50) PRIMARY KEY,
    kode VARCHAR(50) NOT NULL UNIQUE,
    nama VARCHAR(255) NOT NULL,
    singkatan VARCHAR(50),
    instansi_induk VARCHAR(255) DEFAULT 'Kementerian Perhubungan',
    alamat TEXT,
    telepon VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ref_satker_nama ON ref_satuan_kerja(nama);

CREATE TABLE IF NOT EXISTS ref_unit_kerja (
    id VARCHAR(100) PRIMARY KEY,
    kode VARCHAR(50) NOT NULL UNIQUE,
    nama VARCHAR(255) NOT NULL,
    satuan_kerja_id VARCHAR(50) REFERENCES ref_satuan_kerja(id) ON DELETE CASCADE,
    satuan_kerja_nama VARCHAR(255) NOT NULL,
    eselon VARCHAR(50),
    lokasi VARCHAR(255),
    alamat TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ref_unit_kerja_satker ON ref_unit_kerja(satuan_kerja_id);
CREATE INDEX IF NOT EXISTS idx_ref_unit_kerja_nama ON ref_unit_kerja(nama);

-- Seed Satuan Kerja (Eselon I Kemenhub)
INSERT INTO ref_satuan_kerja (id, kode, nama, singkatan, instansi_induk, alamat, telepon) VALUES
('setjen', '001', 'Sekretariat Jenderal', 'SETJEN', 'Kementerian Perhubungan', 'Jl. Medan Merdeka Barat No. 8, Jakarta Pusat', '(021) 3811308'),
('itjen', '002', 'Inspektorat Jenderal', 'ITJEN', 'Kementerian Perhubungan', 'Jl. Medan Merdeka Barat No. 8, Jakarta Pusat', '(021) 3811308'),
('hubdat', '003', 'Ditjen Perhubungan Darat', 'DITJEN HUBDAT', 'Kementerian Perhubungan', 'Gedung Karya Kemenhub, Jl. Medan Merdeka Barat No. 8, Jakarta Pusat', '(021) 3506138'),
('hubla', '004', 'Ditjen Perhubungan Laut', 'DITJEN HUBLA', 'Kementerian Perhubungan', 'Jl. Medan Merdeka Timur No. 5, Jakarta Pusat', '(021) 3813269'),
('hubud', '005', 'Ditjen Perhubungan Udara', 'DITJEN HUBUD', 'Kementerian Perhubungan', 'Gedung Karya Kemenhub, Jl. Medan Merdeka Barat No. 8, Jakarta Pusat', '(021) 3505550'),
('djka', '006', 'Ditjen Perkeretaapian', 'DJKA', 'Kementerian Perhubungan', 'Gedung Karya Kemenhub, Jl. Medan Merdeka Barat No. 8, Jakarta Pusat', '(021) 3505550'),
('bkt', '007', 'Badan Kebijakan Transportasi', 'BKT', 'Kementerian Perhubungan', 'Jl. Medan Merdeka Timur No. 5, Jakarta Pusat', '(021) 34832960'),
('bpsdm', '008', 'Badan Pengembangan Sumber Daya Manusia Perhubungan', 'BPSDM', 'Kementerian Perhubungan', 'Jl. Medan Merdeka Timur No. 5, Jakarta Pusat', '(021) 3456585'),
('bptj', '009', 'Badan Pengelola Transportasi Jabodetabek', 'BPTJ', 'Kementerian Perhubungan', 'Jl. MT Haryono Kav. 45-46, Jakarta Selatan', '(021) 80878100'),
('djitm', '018', 'Ditjen Integrasi Transportasi dan Multimoda', 'DJITM', 'Kementerian Perhubungan', 'Jl. Medan Merdeka Barat No. 8, Jakarta Pusat', '(021) 3811308')
ON CONFLICT (id) DO UPDATE SET
    kode = EXCLUDED.kode,
    nama = EXCLUDED.nama,
    singkatan = EXCLUDED.singkatan,
    updated_at = CURRENT_TIMESTAMP;

-- Seed Core Unit Kerja BPSDM
INSERT INTO ref_unit_kerja (id, kode, nama, satuan_kerja_id, satuan_kerja_nama, eselon, lokasi, alamat) VALUES
('008001000000000', '008001000000000', 'Sekretariat Badan Pengembangan Sumber Daya Manusia Perhubungan', 'bpsdm', 'Badan Pengembangan Sumber Daya Manusia Perhubungan', 'Eselon II', 'Jakarta Pusat', 'Jl. Medan Merdeka Timur No. 5, Jakarta Pusat'),
('008002000000000', '008002000000000', 'Pusat Pengembangan Sumber Daya Manusia Perhubungan Darat', 'bpsdm', 'Badan Pengembangan Sumber Daya Manusia Perhubungan', 'Eselon II', 'Salatiga', 'Jl. Soekarno-Hatta No. 25, Salatiga, Jawa Tengah'),
('008003000000000', '008003000000000', 'Pusat Pengembangan Sumber Daya Manusia Perhubungan Laut', 'bpsdm', 'Badan Pengembangan Sumber Daya Manusia Perhubungan', 'Eselon II', 'Jakarta Utara', 'Jl. Gunung Sahari No. 79, Jakarta Pusat'),
('008004000000000', '008004000000000', 'Pusat Pengembangan Sumber Daya Manusia Perhubungan Udara', 'bpsdm', 'Badan Pengembangan Sumber Daya Manusia Perhubungan', 'Eselon II', 'Tangerang', 'Jl. Raya Curug, Legok, Tangerang, Banten'),
('008006000000000', '008006000000000', 'Pusat Pengembangan Sumber Daya Manusia Aparatur Perhubungan', 'bpsdm', 'Badan Pengembangan Sumber Daya Manusia Perhubungan', 'Eselon II', 'Bogor', 'Jl. Raya Parung-Bogor KM. 26, Kemang, Bogor, Jawa Barat')
ON CONFLICT (id) DO UPDATE SET
    nama = EXCLUDED.nama,
    satuan_kerja_id = EXCLUDED.satuan_kerja_id,
    satuan_kerja_nama = EXCLUDED.satuan_kerja_nama,
    updated_at = CURRENT_TIMESTAMP;
