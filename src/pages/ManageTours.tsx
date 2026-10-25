import React, { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { Upload, Plus, ArrowLeft } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import { tourApi, CLOUDINARY_IMAGE_UPLOAD_LINK, CLOUDINARY_UPLOAD_PRESET, type Tour } from '../services/api';
import axios from 'axios';

const ManageTours: React.FC = () => {
  const navigate = useNavigate();
  const { userType } = useAuth();
  
  const [tour, setTour] = useState<Tour>({
    title: '',
    duration: '',
    route: '',
    hotel: '',
    price: '',
    included: '',
    notIncluded: '',
    img: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?q=80&w=2921&auto=format&fit=crop'
  });
  
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Protected Route logic
  if (userType !== 'admin') {
    return <Navigate to="/tours" replace />;
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setTour(prev => ({ ...prev, [name]: value }));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    const file = files[0];

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

      const response = await axios.post(CLOUDINARY_IMAGE_UPLOAD_LINK, formData);
      if (response.data?.secure_url) {
        setTour(prev => ({ ...prev, img: response.data.secure_url }));
      }
    } catch (error) {
      console.warn("Cloudinary upload failed, reading locally as Data URL:", error);
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result;
        if (typeof result === 'string') {
          setTour(prev => ({ ...prev, img: result }));
        }
      };
      reader.readAsDataURL(file);
    } finally {
      setIsUploading(false);
    }
  };

  const PRESET_IMAGES = [
    { label: "Mountains", url: "https://images.unsplash.com/photo-1542314831-c6a4d1429df4?q=80&w=2940&auto=format&fit=crop" },
    { label: "Palace", url: "https://images.unsplash.com/photo-1447752875215-b2761acb3c5d?q=80&w=2940&auto=format&fit=crop" },
    { label: "Backwaters", url: "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?q=80&w=2832&auto=format&fit=crop" },
    { label: "Beach", url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=2946&auto=format&fit=crop" },
    { label: "Swiss Alps", url: "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?q=80&w=2921&auto=format&fit=crop" }
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      await tourApi.createTour(tour);
      navigate('/tours');
    } catch (error) {
      console.error("Tour addition failed:", error);
      alert("Failed to add tour.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen pt-24 pb-16 px-6 md:px-12 max-w-[1200px] mx-auto w-full">
      <button 
        onClick={() => navigate('/tours')}
        className="flex items-center gap-2 text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)] hover:text-[var(--color-brand-charcoal)] transition-colors mb-12"
      >
        <ArrowLeft className="w-3 h-3" /> Back to Tours
      </button>

      <div className="mb-12">
        <span className="text-[10px] font-bold tracking-[0.3em] uppercase text-[var(--color-brand-accent)] block mb-4">
          Admin Portal
        </span>
        <h1 className="text-4xl md:text-5xl font-serif text-[var(--color-brand-charcoal)]">
          Manage Tours
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        {/* Left: Image Upload Preview */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className="w-full aspect-[4/5] rounded-3xl overflow-hidden bg-[var(--color-brand-surface)] border border-[var(--color-brand-border)] relative group shadow-lg">
            <img 
              src={tour.img} 
              alt="Tour Preview" 
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
              <label className="cursor-pointer bg-white/90 text-[var(--color-brand-charcoal)] px-6 py-3 rounded-full text-[11px] font-bold tracking-[0.1em] uppercase hover:bg-white transition-colors flex items-center gap-2 shadow-xl">
                {isUploading ? 'Uploading...' : <><Upload className="w-4 h-4" /> Change Image</>}
                <input 
                  type="file" 
                  className="hidden" 
                  accept="image/*"
                  onChange={handleImageUpload}
                  disabled={isUploading}
                />
              </label>
            </div>
          </div>
          <div>
            <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)] block mb-2">Or Choose Preset Imagery</span>
            <div className="flex flex-wrap gap-2">
              {PRESET_IMAGES.map((preset) => (
                <button
                  type="button"
                  key={preset.label}
                  onClick={() => setTour(prev => ({ ...prev, img: preset.url }))}
                  className={`px-3 py-1.5 rounded-full text-[10px] font-bold tracking-wider uppercase border transition-colors ${tour.img === preset.url ? 'bg-[var(--color-brand-charcoal)] text-white border-[var(--color-brand-charcoal)]' : 'bg-transparent text-[var(--color-brand-charcoal)] border-[var(--color-brand-border)] hover:border-[var(--color-brand-charcoal)]'}`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
          <p className="text-center text-xs text-[var(--color-brand-charcoal-light)]">
            Upload custom image or select one of our curated high-res presets.
          </p>
        </div>

        {/* Right: Form */}
        <motion.div 
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="lg:col-span-7 bg-[var(--color-brand-surface)]/60 backdrop-blur-md p-8 md:p-10 rounded-3xl border border-[var(--color-brand-border)] shadow-sm"
        >
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)] block mb-2">Title</label>
              <input type="text" name="title" required value={tour.title} onChange={handleInputChange} className="form-input-styled" placeholder="e.g. Majestic Alps Retreat" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)] block mb-2">Duration</label>
                <input type="text" name="duration" required value={tour.duration} onChange={handleInputChange} className="form-input-styled" placeholder="e.g. 5 Days / 4 Nights" />
              </div>
              <div>
                <label className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)] block mb-2">Route</label>
                <input type="text" name="route" required value={tour.route} onChange={handleInputChange} className="form-input-styled" placeholder="e.g. Zurich - Lucerne - Interlaken" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)] block mb-2">Hotel</label>
                <input type="text" name="hotel" required value={tour.hotel} onChange={handleInputChange} className="form-input-styled" placeholder="e.g. 4-Star Premium Stays" />
              </div>
              <div>
                <label className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)] block mb-2">Price</label>
                <input type="text" name="price" required value={tour.price} onChange={handleInputChange} className="form-input-styled" placeholder="e.g. ₹45,000" />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)] block mb-2">Included</label>
              <textarea name="included" required value={tour.included} onChange={handleInputChange} className="form-input-styled min-h-[100px]" placeholder="Meals, Transfers, Guide..." />
            </div>

            <div>
              <label className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)] block mb-2">Not Included</label>
              <textarea name="notIncluded" required value={tour.notIncluded} onChange={handleInputChange} className="form-input-styled min-h-[100px]" placeholder="Flights, Personal Expenses..." />
            </div>

            <div className="pt-6">
              <button 
                type="submit"
                disabled={isSubmitting || isUploading}
                className="w-full md:w-auto md:px-12 py-4 rounded-xl bg-[var(--color-brand-charcoal)] text-[var(--color-brand-background)] text-[11px] font-bold tracking-[0.15em] uppercase hover:bg-[var(--color-brand-accent)] transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" /> {isSubmitting ? 'Adding...' : 'Add Tour'}
              </button>
            </div>
          </form>
        </motion.div>
      </div>

      <style>{`
        .form-input-styled {
          width: 100%;
          padding: 1rem 1.25rem;
          border-radius: 0.75rem;
          background-color: var(--color-brand-background);
          border: 1px solid var(--color-brand-border);
          color: var(--color-brand-charcoal);
          font-size: 0.875rem;
          font-weight: 500;
          transition: border-color 0.2s;
          outline: none;
        }
        .form-input-styled:focus {
          border-color: var(--color-brand-charcoal);
        }
      `}</style>
    </div>
  );
};

export default ManageTours;
