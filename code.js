function round(value, precision) { return +(value.toFixed(precision || 4)); }
function gToOz(value) { return round(value * 0.035274); }
function ozToG(value) { return round(value * 28.3495); }
function mmToIn(value) { return round(value * 0.0393701); }
function inToMM(value) { return round(value * 25.4); }

function screenSettings() {
    var self = this;

    self.dpi = ko.observable(96);
    self.scale = ko.observable(1);

    self.inToPx = function (inches) {
        return self.dpi() * self.scale() * inches;
    };
}

function weightPlacementViewModel() {
    var self = this;

    self.screenSettings = new screenSettings();
    self.weightUnits = ko.observable("oz");
    
    self.changeWeightUnits = ko.computed({
        read: self.weightUnits,
        write: function (value) {
            var convert = value == "g" ? ozToG : gToOz,
                length = self.car.wheels().length;

            for (var i = 0; i < length; i++) {
                var wheel = self.car.wheels()[i];
                wheel.force(convert(wheel.force()));
            }
            self.weightUnits(value);
        }
    });

    self.car = new carViewModel({
        screenSettings: self.screenSettings
    });
    
    self.reset = function () {
        self.weightUnits("oz");
        self.car.reset();
    };
}

function carViewModel(manifest) {
    var self = this;

    self.manifest = manifest;

    self.width = ko.observable(2.75);
    self.height = ko.observable(8);
    self.wheelWidth = ko.observable(7.5);
    
    self.wheelWidthEdit = ko.observable(false);
    self.wheelWidthEditClick = function () {
        self.wheelWidthEdit(true);
    };

    self.attemptedWheelWidth = ko.computed({
        read: self.wheelWidth,
        write: function (value) {
            if (value && !isNaN(value) && value <= 10 && value > 0) {
                self.wheelWidth(parseFloat(value));
            }
        }
    });
    
    self.pxWidth = ko.computed(function () {
        return self.manifest.screenSettings.inToPx(self.width());
    });
    self.pxHeight = ko.computed(function () {
        return self.manifest.screenSettings.inToPx(self.height());
    });

    self.body = new carBodyViewModel({
        screenSettings: self.manifest.screenSettings,
        carWidth: self.width
    });

    var wheelManifest = {
        screenSettings: self.manifest.screenSettings,
        bodyLeft: self.body.left,
        bodyWidth: self.body.width,
        bodyHeight: self.body.height,
        wheelWidth: self.wheelWidth
    };
    
    var dfw = new wheelViewModel(wheelManifest, "DFW", "DFW", "right", 5.625, 0.5);
    var rbw = new wheelViewModel(wheelManifest, "Rear right", "RBW", "right", 0.625, 2.25);
    var lbw = new wheelViewModel(wheelManifest, "Rear left", "LBW", "left", 0.625, 2.25);
    self.wheels = ko.observableArray([dfw, lbw, rbw]);
    
    self.reset = function () {
        self.wheelWidth(7.5);
        self.body.reset();
        for(var i = 0; i < self.wheels().length; i++) {
            self.wheels()[i].reset();
        }
    };
    
    self.wheelBase = ko.computed({
        read: function () {
            var bw = dfw.side() == "left" ? lbw : rbw;
            return dfw.position() - bw.position();
        },
        write: function (value) {
            var bw = dfw.side() == "left" ? lbw : rbw;
            if (!isNaN(value) && 
                value <= (self.body.height() - bw.position()) && 
                value > 0) {
                dfw.position(bw.position() + parseFloat(value));
            }
        }
    });
    
    self.wheelBaseSlider = ko.computed({
        read: function () {
            return self.wheelBase() * 10000.0;
        },
        write: function (value) {
            self.wheelBase(value / 10000.0);
        }
    });
    
    self.wheelBaseFraction = ko.computed(function () {
        return fraction(self.wheelBase());
    });
    
    self.wheelBaseEdit = ko.observable(false);
    self.wheelBaseEditClick = function () {
        self.wheelBaseEdit(true);
    };
    
    self.bodyCenter = ko.computed(function () {
        return round(self.body.width() / 2.0); 
    });
    self.backAxlePosition = ko.computed(function () {
       return round((rbw.position() + lbw.position()) / 2.0);
    });

    self.actualComX = ko.computed(function () {
        var num = 0.0,
            denom = 0.0,
            length = self.wheels().length;

        for (var i = 0; i < length; i++) {
            var wheel = self.wheels()[i];
            num += (wheel.force() * (wheel.contactPosition() - self.body.left()));
            denom += wheel.force();
        }

        return round(num / denom);
    });

    self.actualComY = ko.computed(function () {
        var num = 0.0,
            denom = 0.0,
            length = self.wheels().length;

        for (var i = 0; i < length; i++) {
            var wheel = self.wheels()[i];
            num += (wheel.force() * wheel.position());
            denom += wheel.force();
        }

        return round(num / denom);
    });
    
    self.actualWeight = ko.computed(function () {
        var sum = 0.0,
            length = self.wheels().length;

        for (var i = 0; i < length; i++) {
            var wheel = self.wheels()[i];
            sum += wheel.force();
        }

        return round(sum);
    });
    
    self.comXOffCenter = ko.computed(function () {
        return round(self.actualComX() - self.bodyCenter()); 
    });
    
    self.comXOffCenterFraction = ko.computed(function () {
        return fraction(self.comXOffCenter());
    });
    
    self.comYOffBackAxle = ko.computed(function () {
       return round(self.actualComY() - self.backAxlePosition());
    });
    
    self.comYOffBackAxleFraction = ko.computed(function () {
        return fraction(self.comYOffBackAxle());
    });

    self.pxActualComX = ko.computed(function () {
        return self.manifest.screenSettings.inToPx(self.actualComX() + self.body.left());
    });
    self.pxActualComY = ko.computed(function () {
        return self.manifest.screenSettings.inToPx(self.body.height() - self.actualComY());
    });
    self.pxBackAxlePosition = ko.computed(function () {
        return self.manifest.screenSettings.inToPx(self.body.height() - self.backAxlePosition());
    });
    self.pxBodyCenter = ko.computed(function () {
        return self.manifest.screenSettings.inToPx(self.bodyCenter() + self.body.left());
    });
}

function carBodyViewModel(manifest) {
    var self = this;

    self.manifest = manifest;

    self.width = ko.observable(1.75);
    self.height = ko.observable(7);
    self.weight = ko.observable(20);
    
    self.reset = function () {
        self.width(1.75);
        self.height(7);
    };

    self.attemptedWidth = ko.computed({
        read: self.width,
        write: function (value) {
            if (value && !isNaN(value) && value <= 2.75 && value > 0) {
                self.width(parseFloat(value));
            }
        }
    });
    self.attemptedHeight = ko.computed({
        read: self.height,
        write: function (value) {
            if (value && !isNaN(value) && value <= 10 && value > 0) {
                self.height(parseFloat(value));
            }
        }
    });

    self.left = ko.computed(function () {
        return Math.max((self.manifest.carWidth() - self.width()) / 2, 0);
    });
    self.pxWidth = ko.computed(function () {
        return self.manifest.screenSettings.inToPx(self.width()) - 2;
    });
    self.pxHeight = ko.computed(function () {
        return self.manifest.screenSettings.inToPx(self.height());
    });
    self.pxLeft = ko.computed(function () {
        return self.manifest.screenSettings.inToPx(self.left());
    });
}

function wheelViewModel(manifest, title, name, side, position, force) {
    var self = this;

    self.manifest = manifest;
    self.title = title;
    self.name = name;
    self.side = ko.observable(side);
    self.position = ko.observable(position);

    self.width = ko.computed(function () {
      return mmToIn(self.manifest.wheelWidth());  
    });
    self.height = ko.observable(1.125);
    self.weight = ko.observable(2.7);
    self.axleWidth = ko.observable(0.75);
    self.axleHeight = ko.observable(0.091);
    self.axleWeight = ko.observable(2.5);
    self.force = ko.observable(force);
    self.contactOffset = ko.observable(0.0);
    
    self.reset = function () {
        self.contactOffset(0.0);
        self.force(force);
        self.position(position);
        self.side(side);
    };
    
    self.offsetEdit = ko.observable(false);
    self.offsetEditClick = function () {
         self.offsetEdit(true);  
    };

    self.positionEdit = ko.observable(false);
    self.positionEditClick = function () {
        self.positionEdit(true);  
    };
    
    self.forceEdit = ko.observable(false);
    self.forceEditClick = function () {
        self.forceEdit(true);
    };

    self.attemptedForce = ko.computed({
        read: self.force,
        write: function (value) {
            if (value && !isNaN(value) && value >= 0) {
                self.force(parseFloat(value));
            }
        }
    });

    self.attemptedPosition = ko.computed({
        read: self.position,
        write: function (value) {
            if (value && !isNaN(value) && value >= 0) {
                self.position(parseFloat(value));
            }
        }
    });
    
    self.attemptedSliderPosition = ko.computed({
        read: function () {
            return self.position() * 10000.0;   
        },
        write: function (value) {
            if (value && !isNaN(value) && value >= 0) {
                self.position(parseFloat(value) / 10000.0);
            }
        }
    });

    self.attemptedContactOffset = ko.computed({
        read: self.contactOffset,
        write: function (value) {
            if (!isNaN(value) && value <= 1 && value >= -1 &&
               self.contactOffset() != parseFloat(value)) {
                self.contactOffset(parseFloat(value));
            }
        }
    });
    
    self.positionFraction = ko.computed(function () {
       return fraction(self.position()); 
    });

    self.left = ko.computed(function () {
        return self.side() == "left" ? 
            self.manifest.bodyLeft() - self.width() + self.contactOffset() : 
            self.manifest.bodyLeft() + self.manifest.bodyWidth() + self.contactOffset();
    });
    self.top = ko.computed(function () {
        return self.manifest.bodyHeight() - self.position() - (self.height() / 2);
    });
    self.contactPosition = ko.computed(function () {
        var contact = self.name == "DFW" ?
            (self.side() == "right" ? "right" : "left") :
            (self.side() == "right" ? "left" : "right");
        return contact == "left" ?
            self.left() :
            self.left() + self.width();
    });
    
    self.axleLeft = ko.computed(function () {
        return self.side() == "left" ? 
            self.manifest.bodyLeft() - self.width() + self.contactOffset() :
            self.manifest.bodyLeft() + self.manifest.bodyWidth() + self.width() + self.contactOffset() - self.axleWidth();
    });
    self.axleTop = ko.computed(function () {
        return self.manifest.bodyHeight() - self.position() - (self.axleHeight() / 2);
    });

    self.pxWidth = ko.computed(function () {
        return self.manifest.screenSettings.inToPx(self.width());
    });
    self.pxHeight = ko.computed(function () {
        return self.manifest.screenSettings.inToPx(self.height());
    });
    self.pxTop = ko.computed(function () {
        return self.manifest.screenSettings.inToPx(self.top());
    });
    self.pxLeft = ko.computed(function () {
        return self.manifest.screenSettings.inToPx(self.left());
    });
    self.pxAxleWidth = ko.computed(function () {
        return self.manifest.screenSettings.inToPx(self.axleWidth());
    });
    self.pxAxleHeight = ko.computed(function () {
        return self.manifest.screenSettings.inToPx(self.axleHeight());
    });
    self.pxAxleTop = ko.computed(function () {
        return self.manifest.screenSettings.inToPx(self.axleTop());
    });
    self.pxAxleLeft = ko.computed(function () {
        return self.manifest.screenSettings.inToPx(self.axleLeft());
    });
    self.pxContactLeft = ko.computed(function () {
        return self.manifest.screenSettings.inToPx(self.contactPosition()); 
    });
}

ko.bindingHandlers.slider = {
  init: function (element, valueAccessor, allBindingsAccessor) {
    var options = allBindingsAccessor().sliderOptions || {};
    $(element).slider(options);
    ko.utils.registerEventHandler(element, "slidechange", function (event, ui) {
        var observable = valueAccessor();
        observable(ui.value);
    });
    ko.utils.domNodeDisposal.addDisposeCallback(element, function () {
        $(element).slider("destroy");
    });
    ko.utils.registerEventHandler(element, "slide", function (event, ui) {
        var observable = valueAccessor();
        observable(ui.value);
    });
  },
  update: function (element, valueAccessor) {
    var value = ko.utils.unwrapObservable(valueAccessor());
    if (isNaN(value)) value = 0;
    $(element).slider("value", value);
  }
};

ko.bindingHandlers.returnKey = {
    init: function(element, valueAccessor, allBindingsAccessor, viewModel) {
        ko.utils.registerEventHandler(element, 'keydown', function(evt) {
            if (evt.keyCode === 13) {
                evt.preventDefault();
                evt.target.blur();
                valueAccessor().call(viewModel);
            }
        });
    }
};

function fraction (value) {
    var whole = Math.floor(value),
        dec = value - whole,
        eps = 0.000001
    
    if (dec > eps) {    
        for (var i = 2.0; i <= 64; i *= 2.0) {
            var test = 1.0 / i,
                testResult = dec / test,
                num = Math.floor(testResult);
            if (Math.abs(num - testResult) < eps) {
                var result = whole > 0 ? whole.toFixed(0) + " " : "";
                return result + num.toFixed(0) + "/" + i.toFixed(0);
            }
        }
    }

    return value;    
}

$(document).ready(function() {
        ko.applyBindings(new weightPlacementViewModel());
});